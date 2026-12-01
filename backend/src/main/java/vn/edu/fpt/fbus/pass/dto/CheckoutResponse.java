package vn.edu.fpt.fbus.pass.dto;

public record CheckoutResponse(
        long orderCode,
        int amount,
        String checkoutUrl,
        String qrCode,
        boolean mockMode
) {}
