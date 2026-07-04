package run.halo.moments;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

@Slf4j
@Component
public class LivePhotoTranscodeService {

    static final long MAX_SOURCE_BYTES = 80L * 1024 * 1024;

    static final Duration TRANSCODE_TIMEOUT = Duration.ofSeconds(60);

    public Mono<byte[]> transcode(Path input) {
        return Mono.fromCallable(() -> transcodeBlocking(input))
            .subscribeOn(Schedulers.boundedElastic());
    }

    private byte[] transcodeBlocking(Path input) throws IOException, InterruptedException {
        var sourceSize = Files.size(input);
        if (sourceSize > MAX_SOURCE_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                "Live Photo video must be less than 80 MB");
        }

        var output = Files.createTempFile("halo-live-photo-preview-", ".mp4");
        var logFile = Files.createTempFile("halo-live-photo-ffmpeg-", ".log");
        try {
            var command = List.of(
                "ffmpeg",
                "-hide_banner",
                "-y",
                "-i", input.toString(),
                "-vf", "scale='min(720,iw)':-2",
                "-c:v", "libx264",
                "-profile:v", "baseline",
                "-preset", "veryfast",
                "-crf", "28",
                "-c:a", "aac",
                "-b:a", "64k",
                "-movflags", "+faststart",
                output.toString()
            );
            var process = new ProcessBuilder(command)
                .redirectErrorStream(true)
                .redirectOutput(logFile.toFile())
                .start();

            var finished = process.waitFor(TRANSCODE_TIMEOUT.toSeconds(), TimeUnit.SECONDS);
            if (!finished) {
                process.destroyForcibly();
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Live Photo transcode timed out");
            }
            if (process.exitValue() != 0) {
                var detail = readLog(logFile);
                log.warn("Live Photo ffmpeg transcode failed: {}", detail);
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Live Photo transcode failed");
            }
            return Files.readAllBytes(output);
        } catch (IOException e) {
            if ("ffmpeg".equals(e.getMessage()) || e.getMessage() != null
                && e.getMessage().contains("No such file")) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "ffmpeg is not available");
            }
            throw e;
        } finally {
            deleteQuietly(output);
            deleteQuietly(logFile);
        }
    }

    private String readLog(Path logFile) {
        try {
            var content = Files.readString(logFile);
            return content.length() > 2000 ? content.substring(content.length() - 2000) : content;
        } catch (IOException e) {
            return "Unable to read ffmpeg log";
        }
    }

    static void deleteQuietly(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            log.debug("Failed to delete temporary file {}", path, e);
        }
    }
}
