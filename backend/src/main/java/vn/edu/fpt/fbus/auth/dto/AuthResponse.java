package vn.edu.fpt.fbus.auth.dto;

public record AuthResponse(
        String token,
        UserSummary user,
        String redirectUrl
) {}
