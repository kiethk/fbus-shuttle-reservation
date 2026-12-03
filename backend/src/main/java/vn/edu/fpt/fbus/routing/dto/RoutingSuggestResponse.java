package vn.edu.fpt.fbus.routing.dto;

import java.util.List;

public record RoutingSuggestResponse(
        boolean outOfServiceArea,
        String message,
        String originLabel,
        String destinationLabel,
        boolean userHasActivePass,
        List<RoutingOptionItem> options,
        String nearestOriginNote,
        String nearestDestNote
) {}
