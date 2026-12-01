package vn.edu.fpt.fbus.auth.dto;

public record RequestOtpResponse(
        String message,
        String maskedEmail
) {}
