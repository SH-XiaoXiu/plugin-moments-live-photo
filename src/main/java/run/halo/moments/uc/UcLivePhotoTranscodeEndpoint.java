package run.halo.moments.uc;

import org.springdoc.webflux.core.fn.SpringdocRouteBuilder;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.server.RouterFunction;
import org.springframework.web.reactive.function.server.ServerResponse;
import run.halo.app.core.extension.endpoint.CustomEndpoint;
import run.halo.app.extension.GroupVersion;
import run.halo.moments.AbstractLivePhotoTranscodeEndpoint;
import run.halo.moments.LivePhotoTranscodeService;

@Component
public class UcLivePhotoTranscodeEndpoint extends AbstractLivePhotoTranscodeEndpoint
    implements CustomEndpoint {

    public UcLivePhotoTranscodeEndpoint(LivePhotoTranscodeService transcodeService) {
        super(transcodeService);
    }

    @Override
    public RouterFunction<ServerResponse> endpoint() {
        final var tag = "uc.api.moment.halo.run/v1alpha1/live-photo";
        return SpringdocRouteBuilder.route()
            .POST("live-photo/transcode", this::transcode,
                builder -> builder.operationId("TranscodeMyLivePhoto")
                    .description("Transcodes a Live Photo video into a bandwidth-friendly MP4.")
                    .tag(tag))
            .build();
    }

    @Override
    public GroupVersion groupVersion() {
        return GroupVersion.parseAPIVersion("uc.api.moment.halo.run/v1alpha1");
    }
}
