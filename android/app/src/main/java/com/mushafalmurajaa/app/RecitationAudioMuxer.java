package com.mushafalmurajaa.app;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.Arrays;

/** Writes the original AAC packets into a single MPEG-4 audio track. */
final class RecitationAudioMuxer {
    private static final int MAX_PACKET_BYTES = 64 * 1024;
    private static final int MAX_CODEC_CONFIG_BYTES = 4096;
    private static final long MICROS_PER_SECOND = 1_000_000L;

    static final class IncompatibleAudio extends IOException {
        IncompatibleAudio(String message) {
            super(message);
        }

        IncompatibleAudio(String message, Throwable cause) {
            super(message, cause);
        }
    }

    private static final class AudioConfig {
        final int sampleRate;
        final int channelCount;
        final byte[] codecData;

        AudioConfig(MediaFormat format) throws IncompatibleAudio {
            if (!MediaFormat.MIMETYPE_AUDIO_AAC.equals(format.getString(MediaFormat.KEY_MIME))
                    || !format.containsKey(MediaFormat.KEY_SAMPLE_RATE)
                    || !format.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                throw new IncompatibleAudio("The clip does not have a supported AAC track");
            }
            sampleRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE);
            channelCount = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            ByteBuffer buffer = format.getByteBuffer("csd-0");
            if (sampleRate <= 0 || channelCount <= 0 || buffer == null || !buffer.hasRemaining()
                    || buffer.remaining() > MAX_CODEC_CONFIG_BYTES) {
                throw new IncompatibleAudio("The AAC track is missing its configuration");
            }
            ByteBuffer copy = buffer.duplicate();
            codecData = new byte[copy.remaining()];
            copy.get(codecData);
        }

        boolean matches(AudioConfig other) {
            return sampleRate == other.sampleRate && channelCount == other.channelCount
                    && Arrays.equals(codecData, other.codecData);
        }
    }

    private RecitationAudioMuxer() { }

    static void merge(File source, long[] sizes, File output) throws IOException {
        MediaMuxer muxer = new MediaMuxer(output.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        try (FileInputStream input = new FileInputStream(source)) {
            AudioConfig reference = null;
            int outputTrack = -1;
            long offset = 0;
            long nextTimeUs = 0;
            ByteBuffer packet = ByteBuffer.allocateDirect(MAX_PACKET_BYTES);
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();

            for (long size : sizes) {
                MediaExtractor extractor = new MediaExtractor();
                try {
                    try {
                        extractor.setDataSource(input.getFD(), offset, size);
                    } catch (IOException | IllegalArgumentException error) {
                        throw new IncompatibleAudio("The recording segment could not be opened", error);
                    }
                    if (extractor.getTrackCount() != 1) {
                        throw new IncompatibleAudio("The clip must have one audio track");
                    }
                    MediaFormat format = extractor.getTrackFormat(0);
                    AudioConfig config = new AudioConfig(format);
                    if (reference == null) {
                        reference = config;
                        // Only copy the codec information. Clip-specific timing does not apply to the merged track.
                        MediaFormat outputFormat = MediaFormat.createAudioFormat(
                            MediaFormat.MIMETYPE_AUDIO_AAC, config.sampleRate, config.channelCount
                        );
                        outputFormat.setByteBuffer("csd-0", ByteBuffer.wrap(config.codecData));
                        outputTrack = muxer.addTrack(outputFormat);
                        muxer.start();
                    } else if (!reference.matches(config)) {
                        throw new IncompatibleAudio("The recordings use different AAC configurations");
                    }
                    extractor.selectTrack(0);
                    nextTimeUs = writeClip(extractor, muxer, outputTrack, nextTimeUs, config.sampleRate, packet, info);
                } finally {
                    extractor.release();
                }
                offset += size;
            }

            packet.clear();
            info.set(0, 0, nextTimeUs, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
            muxer.writeSampleData(outputTrack, packet, info);
            muxer.stop();
        } finally {
            muxer.release();
        }
    }

    private static long writeClip(MediaExtractor extractor, MediaMuxer muxer, int outputTrack, long nextTimeUs,
                                  int sampleRate, ByteBuffer packet, MediaCodec.BufferInfo info) throws IOException {
        long firstTimeUs = extractor.getSampleTime();
        if (firstTimeUs < 0) throw new IncompatibleAudio("The recording segment contains no audio");
        long lastTimeUs = -1;
        long packetDurationUs = Math.max(1, (1024 * MICROS_PER_SECOND + sampleRate / 2) / sampleRate);

        while (extractor.getSampleTrackIndex() >= 0) {
            long timeUs = extractor.getSampleTime();
            if (timeUs < firstTimeUs || timeUs <= lastTimeUs) {
                throw new IncompatibleAudio("The recording has invalid AAC sample timestamps");
            }
            int flags = extractor.getSampleFlags();
            if ((flags & (MediaExtractor.SAMPLE_FLAG_ENCRYPTED | MediaExtractor.SAMPLE_FLAG_PARTIAL_FRAME)) != 0) {
                throw new IncompatibleAudio("The recording has an unsupported AAC sample");
            }
            packet.clear();
            int size = extractor.readSampleData(packet, 0);
            if (size <= 0 || size > packet.capacity()) {
                throw new IncompatibleAudio("The recording has an invalid AAC sample size");
            }
            int outputFlags = (flags & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;
            info.set(0, size, Math.addExact(nextTimeUs, timeUs - firstTimeUs), outputFlags);
            muxer.writeSampleData(outputTrack, packet, info);
            if (lastTimeUs >= 0) packetDurationUs = timeUs - lastTimeUs;
            lastTimeUs = timeUs;
            if (!extractor.advance()) break;
        }

        if (lastTimeUs < 0) throw new IncompatibleAudio("The recording segment contains no audio");
        return Math.addExact(Math.addExact(nextTimeUs, lastTimeUs - firstTimeUs), packetDurationUs);
    }
}
