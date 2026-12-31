#define _GNU_SOURCE
#include <dlfcn.h>
#include <math.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

enum {
    SANGRIA_BACKEND_NONE = 0,
    SANGRIA_BACKEND_PULSE = 1,
    SANGRIA_BACKEND_ALSA = 2,
    SANGRIA_CHUNK_FRAMES = 256,
    SANGRIA_MAX_VOICES = 16,
    SANGRIA_QUEUE_CAP = 64,
};

typedef struct {
    int format;
    uint32_t rate;
    uint8_t channels;
} sangria_pa_sample_spec;

typedef struct {
    uint32_t maxlength;
    uint32_t tlength;
    uint32_t prebuf;
    uint32_t minreq;
    uint32_t fragsize;
} sangria_pa_buffer_attr;

typedef void *(*pa_simple_new_fn)(
    const char *server,
    const char *name,
    int dir,
    const char *dev,
    const char *stream_name,
    const sangria_pa_sample_spec *ss,
    const void *map,
    const sangria_pa_buffer_attr *attr,
    int *error
);
typedef int (*pa_simple_write_fn)(void *s, const void *data, size_t bytes, int *error);
typedef void (*pa_simple_free_fn)(void *s);

typedef int (*snd_pcm_open_fn)(void **pcm, const char *name, int stream, int mode);
typedef int (*snd_pcm_set_params_fn)(
    void *pcm,
    int format,
    int access,
    unsigned int channels,
    unsigned int rate,
    int soft_resample,
    unsigned int latency
);
typedef long (*snd_pcm_writei_fn)(void *pcm, const void *buffer, unsigned long size);
typedef int (*snd_pcm_recover_fn)(void *pcm, int err, int silent);
typedef int (*snd_pcm_close_fn)(void *pcm);

typedef struct {
    float *samples;
    size_t sample_len;
} SangriaClip;

typedef struct {
    uint32_t clip_id;
    size_t pos;
    uint64_t age;
    bool active;
} SangriaVoice;

typedef struct {
    int backend;
    uint32_t sample_rate;
    void *dl_handle;

    // PulseAudio Simple
    void *pa;
    pa_simple_write_fn pa_write;
    pa_simple_free_fn pa_free;

    // ALSA fallback
    void *pcm;
    snd_pcm_writei_fn alsa_writei;
    snd_pcm_recover_fn alsa_recover;
    snd_pcm_close_fn alsa_close;

    SangriaClip *clips;
    uint32_t clip_count;

    SangriaVoice voices[SANGRIA_MAX_VOICES];
    uint64_t age_seq;

    _Atomic uint32_t q_head;
    _Atomic uint32_t q_tail;
    uint32_t q_clips[SANGRIA_QUEUE_CAP];

    _Atomic uint8_t stop;
    _Atomic uint8_t muted;
    bool thread_started;
    pthread_t thread;
} SangriaAudioDev;

static inline float sangria_soft_limit(float x) {
    if (!isfinite(x)) {
        return 0.0f;
    }
    const float knee = 0.75f;
    const float headroom = 0.21f;
    if (x > knee) {
        return knee + headroom * tanhf((x - knee) / headroom);
    }
    if (x < -knee) {
        return -knee - headroom * tanhf((-x - knee) / headroom);
    }
    return x;
}

static void sangria_spawn_voice(SangriaAudioDev *dev, uint32_t clip_id) {
    if (clip_id >= dev->clip_count) {
        return;
    }
    const SangriaClip *clip = &dev->clips[clip_id];
    if (!clip->samples || clip->sample_len < 2) {
        return;
    }
    int slot = -1;
    uint64_t oldest_age = UINT64_MAX;
    int oldest_slot = 0;
    for (int i = 0; i < SANGRIA_MAX_VOICES; i++) {
        if (!dev->voices[i].active) {
            slot = i;
            break;
        }
        if (dev->voices[i].age < oldest_age) {
            oldest_age = dev->voices[i].age;
            oldest_slot = i;
        }
    }
    if (slot < 0) {
        slot = oldest_slot;
    }
    dev->age_seq += 1;
    dev->voices[slot].clip_id = clip_id;
    dev->voices[slot].pos = 0;
    dev->voices[slot].age = dev->age_seq;
    dev->voices[slot].active = true;
}

static bool sangria_write_chunk(SangriaAudioDev *dev, const float *buf, size_t frames) {
    if (dev->backend == SANGRIA_BACKEND_PULSE) {
        int err = 0;
        if (dev->pa_write(dev->pa, buf, frames * 2 * sizeof(float), &err) < 0) {
            return false;
        }
        return true;
    }
    if (dev->backend == SANGRIA_BACKEND_ALSA) {
        size_t offset_frames = 0;
        while (offset_frames < frames) {
            if (atomic_load_explicit(&dev->stop, memory_order_acquire) != 0) {
                return false;
            }
            long r = dev->alsa_writei(
                dev->pcm,
                buf + offset_frames * 2,
                (unsigned long)(frames - offset_frames)
            );
            if (r < 0) {
                int rec = dev->alsa_recover(dev->pcm, (int)r, 1);
                if (rec < 0) {
                    return false;
                }
                continue;
            }
            if (r == 0) {
                return false;
            }
            offset_frames += (size_t)r;
        }
        return true;
    }
    return false;
}

static void *sangria_audio_thread(void *arg) {
    SangriaAudioDev *dev = (SangriaAudioDev *)arg;
    float mix[SANGRIA_CHUNK_FRAMES * 2];

    while (atomic_load_explicit(&dev->stop, memory_order_acquire) == 0) {
        uint8_t is_muted = atomic_load_explicit(&dev->muted, memory_order_relaxed);

        // Drain queued triggers from UI thread
        uint32_t head = atomic_load_explicit(&dev->q_head, memory_order_relaxed);
        uint32_t tail = atomic_load_explicit(&dev->q_tail, memory_order_acquire);
        while (head != tail) {
            uint32_t clip_id = dev->q_clips[head & (SANGRIA_QUEUE_CAP - 1)];
            head += 1;
            if (!is_muted) {
                sangria_spawn_voice(dev, clip_id);
            }
        }
        atomic_store_explicit(&dev->q_head, head, memory_order_release);

        memset(mix, 0, sizeof(mix));

        if (is_muted) {
            for (int v = 0; v < SANGRIA_MAX_VOICES; v++) {
                dev->voices[v].active = false;
            }
        } else {
            bool any_active = false;
            const size_t chunk_samples = SANGRIA_CHUNK_FRAMES * 2;
            for (int v = 0; v < SANGRIA_MAX_VOICES; v++) {
                SangriaVoice *voice = &dev->voices[v];
                if (!voice->active) {
                    continue;
                }
                const SangriaClip *clip = &dev->clips[voice->clip_id];
                if (voice->pos >= clip->sample_len) {
                    voice->active = false;
                    continue;
                }
                any_active = true;
                size_t rem = clip->sample_len - voice->pos;
                size_t n = rem < chunk_samples ? rem : chunk_samples;
                const float *src = clip->samples + voice->pos;
                for (size_t i = 0; i < n; i++) {
                    mix[i] += src[i];
                }
                voice->pos += n;
                if (voice->pos >= clip->sample_len) {
                    voice->active = false;
                }
            }
            if (any_active) {
                for (size_t i = 0; i < chunk_samples; i++) {
                    mix[i] = sangria_soft_limit(mix[i]);
                }
            }
        }

        if (!sangria_write_chunk(dev, mix, SANGRIA_CHUNK_FRAMES)) {
            break;
        }
    }
    return NULL;
}

static bool sangria_try_open_pulse(SangriaAudioDev *dev, uint32_t sample_rate) {
    void *dl = dlopen("libpulse-simple.so.0", RTLD_LAZY | RTLD_LOCAL);
    if (!dl) {
        return false;
    }
    pa_simple_new_fn fn_new = (pa_simple_new_fn)dlsym(dl, "pa_simple_new");
    pa_simple_write_fn fn_write = (pa_simple_write_fn)dlsym(dl, "pa_simple_write");
    pa_simple_free_fn fn_free = (pa_simple_free_fn)dlsym(dl, "pa_simple_free");
    if (!fn_new || !fn_write || !fn_free) {
        dlclose(dl);
        return false;
    }

    sangria_pa_sample_spec ss = {
        .format = 5, // PA_SAMPLE_FLOAT32LE
        .rate = sample_rate,
        .channels = 2,
    };
    uint32_t frame_bytes = 2u * (uint32_t)sizeof(float);
    sangria_pa_buffer_attr attr = {
        .maxlength = UINT32_MAX,
        .tlength = 1024u * frame_bytes,
        .prebuf = 256u * frame_bytes,
        .minreq = 256u * frame_bytes,
        .fragsize = UINT32_MAX,
    };
    int err = 0;
    void *pa = fn_new(NULL, "Sangria", 1, NULL, "Card Sound Effects", &ss, NULL, &attr, &err);
    if (!pa) {
        dlclose(dl);
        return false;
    }

    dev->backend = SANGRIA_BACKEND_PULSE;
    dev->dl_handle = dl;
    dev->pa = pa;
    dev->pa_write = fn_write;
    dev->pa_free = fn_free;
    return true;
}

static bool sangria_try_open_alsa(SangriaAudioDev *dev, uint32_t sample_rate) {
    void *dl = dlopen("libasound.so.2", RTLD_LAZY | RTLD_LOCAL);
    if (!dl) {
        return false;
    }
    snd_pcm_open_fn fn_open = (snd_pcm_open_fn)dlsym(dl, "snd_pcm_open");
    snd_pcm_set_params_fn fn_params = (snd_pcm_set_params_fn)dlsym(dl, "snd_pcm_set_params");
    snd_pcm_writei_fn fn_writei = (snd_pcm_writei_fn)dlsym(dl, "snd_pcm_writei");
    snd_pcm_recover_fn fn_recover = (snd_pcm_recover_fn)dlsym(dl, "snd_pcm_recover");
    snd_pcm_close_fn fn_close = (snd_pcm_close_fn)dlsym(dl, "snd_pcm_close");
    if (!fn_open || !fn_params || !fn_writei || !fn_recover || !fn_close) {
        dlclose(dl);
        return false;
    }

    void *pcm = NULL;
    if (fn_open(&pcm, "default", 0 /* SND_PCM_STREAM_PLAYBACK */, 0) < 0 || !pcm) {
        dlclose(dl);
        return false;
    }
    // 14 = SND_PCM_FORMAT_FLOAT_LE, 3 = SND_PCM_ACCESS_RW_INTERLEAVED
    if (fn_params(pcm, 14, 3, 2, sample_rate, 1, 25000) < 0) {
        fn_close(pcm);
        dlclose(dl);
        return false;
    }

    dev->backend = SANGRIA_BACKEND_ALSA;
    dev->dl_handle = dl;
    dev->pcm = pcm;
    dev->alsa_writei = fn_writei;
    dev->alsa_recover = fn_recover;
    dev->alsa_close = fn_close;
    return true;
}

uint64_t sangria_audio_open(uint32_t sample_rate, uint32_t clip_count) {
    if (sample_rate == 0 || clip_count == 0 || clip_count > 256) {
        return 0;
    }
    SangriaAudioDev *dev = (SangriaAudioDev *)calloc(1, sizeof(SangriaAudioDev));
    if (!dev) {
        return 0;
    }
    dev->sample_rate = sample_rate;
    dev->clip_count = clip_count;
    dev->clips = (SangriaClip *)calloc(clip_count, sizeof(SangriaClip));
    if (!dev->clips) {
        free(dev);
        return 0;
    }

    if (!sangria_try_open_pulse(dev, sample_rate) && !sangria_try_open_alsa(dev, sample_rate)) {
        free(dev->clips);
        free(dev);
        return 0;
    }

    return (uint64_t)(uintptr_t)dev;
}

void sangria_audio_set_clip(uint64_t handle, uint32_t clip_id, const float *samples, size_t sample_len) {
    if (handle == 0 || !samples || sample_len < 2) {
        return;
    }
    SangriaAudioDev *dev = (SangriaAudioDev *)(uintptr_t)handle;
    if (dev->thread_started || clip_id >= dev->clip_count) {
        return;
    }
    size_t even_len = sample_len & ~(size_t)1;
    if (even_len == 0) {
        return;
    }
    float *copy = (float *)malloc(even_len * sizeof(float));
    if (!copy) {
        return;
    }
    memcpy(copy, samples, even_len * sizeof(float));
    free(dev->clips[clip_id].samples);
    dev->clips[clip_id].samples = copy;
    dev->clips[clip_id].sample_len = even_len;
}

int32_t sangria_audio_start(uint64_t handle) {
    if (handle == 0) {
        return 0;
    }
    SangriaAudioDev *dev = (SangriaAudioDev *)(uintptr_t)handle;
    if (dev->thread_started) {
        return 1;
    }
    if (pthread_create(&dev->thread, NULL, sangria_audio_thread, dev) != 0) {
        return 0;
    }
    dev->thread_started = true;
    return 1;
}

void sangria_audio_play(uint64_t handle, uint32_t clip_id) {
    if (handle == 0) {
        return;
    }
    SangriaAudioDev *dev = (SangriaAudioDev *)(uintptr_t)handle;
    if (!dev->thread_started || clip_id >= dev->clip_count) {
        return;
    }
    uint32_t tail = atomic_load_explicit(&dev->q_tail, memory_order_relaxed);
    uint32_t head = atomic_load_explicit(&dev->q_head, memory_order_acquire);
    if ((uint32_t)(tail - head) >= SANGRIA_QUEUE_CAP) {
        return;
    }
    dev->q_clips[tail & (SANGRIA_QUEUE_CAP - 1)] = clip_id;
    atomic_store_explicit(&dev->q_tail, tail + 1, memory_order_release);
}

void sangria_audio_set_muted(uint64_t handle, uint8_t muted) {
    if (handle == 0) {
        return;
    }
    SangriaAudioDev *dev = (SangriaAudioDev *)(uintptr_t)handle;
    atomic_store_explicit(&dev->muted, muted ? 1 : 0, memory_order_relaxed);
}

void sangria_audio_close(uint64_t handle) {
    if (handle == 0) {
        return;
    }
    SangriaAudioDev *dev = (SangriaAudioDev *)(uintptr_t)handle;
    atomic_store_explicit(&dev->stop, 1, memory_order_release);
    if (dev->thread_started) {
        pthread_join(dev->thread, NULL);
        dev->thread_started = false;
    }
    if (dev->backend == SANGRIA_BACKEND_PULSE && dev->pa && dev->pa_free) {
        dev->pa_free(dev->pa);
    } else if (dev->backend == SANGRIA_BACKEND_ALSA && dev->pcm && dev->alsa_close) {
        dev->alsa_close(dev->pcm);
    }
    if (dev->dl_handle) {
        dlclose(dev->dl_handle);
    }
    if (dev->clips) {
        for (uint32_t i = 0; i < dev->clip_count; i++) {
            free(dev->clips[i].samples);
        }
        free(dev->clips);
    }
    free(dev);
}
