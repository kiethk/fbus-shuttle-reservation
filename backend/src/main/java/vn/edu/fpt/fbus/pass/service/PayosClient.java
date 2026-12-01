package vn.edu.fpt.fbus.pass.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import vn.edu.fpt.fbus.pass.dto.CreateLinkResult;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Component
public class PayosClient {

    private static final Logger log = LoggerFactory.getLogger(PayosClient.class);
    private static final String PAYOS_BASE_URL = "https://api-merchant.payos.vn";

    private final RestClient restClient;
    private final String clientId;
    private final String apiKey;
    private final String checksumKey;
    private final String returnUrl;
    private final String cancelUrl;
    private final boolean mockMode;

    public PayosClient(
            @Value("${app.payos.client-id:}") String clientId,
            @Value("${app.payos.api-key:}") String apiKey,
            @Value("${app.payos.checksum-key:}") String checksumKey,
            @Value("${app.payos.return-url}") String returnUrl,
            @Value("${app.payos.cancel-url}") String cancelUrl,
            @Value("${app.payos.mock:true}") boolean mockFlag) {
        this.clientId = clientId;
        this.apiKey = apiKey;
        this.checksumKey = checksumKey;
        this.returnUrl = returnUrl;
        this.cancelUrl = cancelUrl;
        this.mockMode = mockFlag || clientId.isBlank() || apiKey.isBlank() || checksumKey.isBlank();
        this.restClient = RestClient.builder().baseUrl(PAYOS_BASE_URL).build();
    }

    public boolean isMock() {
        return mockMode;
    }

    @SuppressWarnings("unchecked")
    public CreateLinkResult createPaymentLink(long orderCode, int amount, String description) {
        if (mockMode) {
            log.info("[PAYOS_MOCK] Tạo link thanh toán giả lập orderCode={}, amount={}", orderCode, amount);
            return new CreateLinkResult(
                    returnUrl + "&mockOrderCode=" + orderCode,
                    "MOCK-PAYOS-QR-" + orderCode + "-" + amount
            );
        }

        String raw = String.format(
                "amount=%d&cancelUrl=%s&description=%s&orderCode=%d&returnUrl=%s",
                amount, cancelUrl, description, orderCode, returnUrl
        );
        String signature = hmacSha256(raw, checksumKey);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("orderCode", orderCode);
        body.put("amount", amount);
        body.put("description", description);
        body.put("returnUrl", returnUrl);
        body.put("cancelUrl", cancelUrl);
        body.put("signature", signature);

        Map<String, Object> resp = restClient.post()
                .uri("/v2/payment-requests")
                .header("x-client-id", clientId)
                .header("x-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(Map.class);

        Map<String, Object> data = resp != null ? (Map<String, Object>) resp.get("data") : null;
        if (data == null) {
            throw new IllegalStateException("PayOS không trả về dữ liệu link thanh toán");
        }
        return new CreateLinkResult(
                String.valueOf(data.get("checkoutUrl")),
                String.valueOf(data.get("qrCode"))
        );
    }

    public void cancelPaymentLink(long orderCode) {
        if (mockMode) return;
        try {
            restClient.post()
                    .uri("/v2/payment-requests/{orderCode}/cancel", orderCode)
                    .header("x-client-id", clientId)
                    .header("x-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("cancellationReason", "Tạo đơn mới"))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Hủy link PayOS {} thất bại (bỏ qua): {}", orderCode, ex.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    public String getPaymentStatus(long orderCode) {
        if (mockMode) return "PENDING";
        try {
            Map<String, Object> resp = restClient.get()
                    .uri("/v2/payment-requests/{orderCode}", orderCode)
                    .header("x-client-id", clientId)
                    .header("x-api-key", apiKey)
                    .retrieve()
                    .body(Map.class);
            Map<String, Object> data = resp != null ? (Map<String, Object>) resp.get("data") : null;
            return data != null ? String.valueOf(data.get("status")) : "PENDING";
        } catch (Exception ex) {
            log.warn("Lỗi kiểm tra trạng thái PayOS {}: {}", orderCode, ex.getMessage());
            return "PENDING";
        }
    }

    public boolean verifyWebhookSignature(Map<String, Object> data, String signature) {
        if (mockMode) return true;
        if (data == null || signature == null) return false;
        List<String> keys = new ArrayList<>(data.keySet());
        Collections.sort(keys);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < keys.size(); i++) {
            String k = keys.get(i);
            Object v = data.get(k);
            if (i > 0) sb.append('&');
            sb.append(k).append('=').append(v == null ? "" : v.toString());
        }
        String expected = hmacSha256(sb.toString(), checksumKey);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                signature.getBytes(StandardCharsets.UTF_8)
        );
    }

    private static String hmacSha256(String data, String key) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] bytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(bytes);
        } catch (Exception e) {
            throw new IllegalStateException("Không thể tạo chữ ký HMAC-SHA256", e);
        }
    }
}
