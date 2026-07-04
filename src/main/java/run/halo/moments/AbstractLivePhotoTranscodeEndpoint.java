package run.halo.moments;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.codec.multipart.FilePart;
import org.springframework.http.codec.multipart.Part;
import org.springframework.web.reactive.function.server.ServerRequest;
import org.springframework.web.reactive.function.server.ServerResponse;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

public abstract class AbstractLivePhotoTranscodeEndpoint {

    private final LivePhotoTranscodeService transcodeService;

    protected AbstractLivePhotoTranscodeEndpoint(LivePhotoTranscodeService transcodeService) {
        this.transcodeService = transcodeService;
    }

    protected Mono<ServerResponse> transcode(ServerRequest request) {
        return request.multipartData()
            .flatMap(parts -> {
                Part part = parts.getFirst("file");
                if (!(part instanceof FilePart filePart)) {
                    return Mono.error(new ResponseStatusException(BAD_REQUEST,
                        "Missing multipart file field: file"));
                }
                return transferToTempFile(filePart)
                    .flatMap(path -> transcodeService.transcode(path)
                        .doFinally(signalType -> LivePhotoTranscodeService.deleteQuietly(path))
                    );
            })
            .flatMap(bytes -> ServerResponse.ok()
                .contentType(MediaType.valueOf("video/mp4"))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                    "attachment; filename=\"live-photo-preview.mp4\"")
                .bodyValue(bytes));
    }

    private Mono<Path> transferToTempFile(FilePart filePart) {
        try {
            var path = Files.createTempFile("halo-live-photo-source-", ".upload");
            return filePart.transferTo(path)
                .thenReturn(path)
                .onErrorResume(error -> {
                    LivePhotoTranscodeService.deleteQuietly(path);
                    return Mono.error(error);
                });
        } catch (IOException e) {
            return Mono.error(e);
        }
    }
}
