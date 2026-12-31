#include <stddef.h>
#include <stdint.h>

// Portable no-op audio backend for non-Linux builds until native
// CoreAudio (macOS) and WASAPI (Windows) drivers are added.
uint64_t sangria_audio_open(uint32_t sample_rate, uint32_t clip_count) {
    (void)sample_rate;
    (void)clip_count;
    return 0;
}

void sangria_audio_set_clip(uint64_t handle, uint32_t clip_id, const float *samples, size_t len) {
    (void)handle;
    (void)clip_id;
    (void)samples;
    (void)len;
}

int32_t sangria_audio_start(uint64_t handle) {
    (void)handle;
    return 0;
}

void sangria_audio_play(uint64_t handle, uint32_t clip_id) {
    (void)handle;
    (void)clip_id;
}

void sangria_audio_set_muted(uint64_t handle, uint8_t muted) {
    (void)handle;
    (void)muted;
}

void sangria_audio_close(uint64_t handle) {
    (void)handle;
}
