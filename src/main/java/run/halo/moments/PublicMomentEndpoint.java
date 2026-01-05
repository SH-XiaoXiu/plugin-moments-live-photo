package run.halo.moments;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.server.RouterFunction;
import org.springframework.web.reactive.function.server.RouterFunctions;
import org.springframework.web.reactive.function.server.ServerRequest;
import org.springframework.web.reactive.function.server.ServerResponse;
import reactor.core.publisher.Mono;
import run.halo.moments.finders.MomentFinder;

/**
 * 公开的 Moment API，无需认证即可访问。
 * 用于主题端 Live Photo JS 库获取数据。
 * 只返回公开且已审核的 moment 数据。
 */
@Component
@RequiredArgsConstructor
public class PublicMomentEndpoint {

    private final MomentFinder momentFinder;

    @Bean
    RouterFunction<ServerResponse> publicMomentRoute() {
        return RouterFunctions.route()
            .GET("/moments/-/data/{name}", this::getMoment)
            .build();
    }

    private Mono<ServerResponse> getMoment(ServerRequest request) {
        String name = request.pathVariable("name");
        // momentFinder.get() 只返回 visible=PUBLIC 且 approved=true 的 moment
        return momentFinder.get(name)
            .flatMap(moment -> ServerResponse.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(moment))
            .switchIfEmpty(ServerResponse.notFound().build());
    }
}
