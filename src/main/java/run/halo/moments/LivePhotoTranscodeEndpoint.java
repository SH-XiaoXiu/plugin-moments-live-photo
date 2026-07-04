package run.halo.moments;

import org.springdoc.webflux.core.fn.SpringdocRouteBuilder;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.server.RouterFunction;
import org.springframework.web.reactive.function.server.ServerResponse;
import run.halo.app.core.extension.endpoint.CustomEndpoint;
import run.halo.app.extension.GroupVersion;

@Component
public class LivePhotoTranscodeEndpoint extends AbstractLivePhotoTranscodeEndpoint
    implements CustomEndpoint {

    public LivePhotoTranscodeEndpoint(LivePhotoTranscodeService transcodeService) {
        super(transcodeService);
    }

    @Override
    public RouterFunction<ServerResponse> endpoint() {
        final var tag = "console.api.moment.halo.run/v1alpha1/LivePhoto";
        return SpringdocRouteBuilder.route()
            .POST("live-photo/transcode", this::transcode,
                builder -> builder.operationId("TranscodeLivePhoto")
                    .description("Transcodes a Live Photo video into a bandwidth-friendly MP4.")
                    .tag(tag))
            .build();
    }

    @Override
    public GroupVersion groupVersion() {
        return GroupVersion.parseAPIVersion("console.api.moment.halo.run/v1alpha1");
    }
}
