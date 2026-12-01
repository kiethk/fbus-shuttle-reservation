package vn.edu.fpt.fbus.pass.dto;

public record CreateLinkResult(
        String checkoutUrl,
        String qrCode
) {}
