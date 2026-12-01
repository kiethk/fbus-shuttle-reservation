package vn.edu.fpt.fbus.pass.service;

import vn.edu.fpt.fbus.pass.dto.CheckoutResponse;
import vn.edu.fpt.fbus.pass.dto.CreateLinkResult;
import vn.edu.fpt.fbus.pass.dto.PassMeResponse;
import vn.edu.fpt.fbus.pass.dto.PassStatusResponse;
import vn.edu.fpt.fbus.pass.entity.MonthlyPass;
import vn.edu.fpt.fbus.pass.entity.PaymentTransaction;
import vn.edu.fpt.fbus.pass.enums.PaymentStatus;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.pass.repository.PaymentTransactionRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class PassService {

    private final MonthlyPassRepository passRepository;
    private final PaymentTransactionRepository txRepository;
    private final SystemConfigService configService;
    private final PayosClient payosClient;

    public PassService(
            MonthlyPassRepository passRepository,
            PaymentTransactionRepository txRepository,
            SystemConfigService configService,
            PayosClient payosClient) {
        this.passRepository = passRepository;
        this.txRepository = txRepository;
        this.configService = configService;
        this.payosClient = payosClient;
    }

    @Transactional
    public CheckoutResponse checkout(User user) {
        List<PaymentTransaction> oldPending = txRepository.findAllByUserIdAndStatus(user.getId(), PaymentStatus.PENDING);
        for (PaymentTransaction old : oldPending) {
            old.setStatus(PaymentStatus.CANCELLED);
            txRepository.save(old);
            payosClient.cancelPaymentLink(old.getOrderCode());
        }

        int price = configService.getInt("pass_price", 50000);
        long orderCode = System.currentTimeMillis();
        String desc = "FBUS " + (user.getStudentId() != null ? user.getStudentId() : "PASS");

        CreateLinkResult link = payosClient.createPaymentLink(orderCode, price, desc);

        PaymentTransaction tx = new PaymentTransaction();
        tx.setUser(user);
        tx.setOrderCode(orderCode);
        tx.setAmount(price);
        tx.setStatus(PaymentStatus.PENDING);
        tx.setCheckoutUrl(link.checkoutUrl());
        txRepository.save(tx);

        return new CheckoutResponse(orderCode, price, link.checkoutUrl(), link.qrCode(), payosClient.isMock());
    }

    @SuppressWarnings("unchecked")
    @Transactional
    public void handleWebhook(Map<String, Object> payload) {
        Map<String, Object> data = (Map<String, Object>) payload.get("data");
        String signature = payload.get("signature") != null ? String.valueOf(payload.get("signature")) : null;

        if (!payosClient.verifyWebhookSignature(data, signature)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chữ ký PayOS webhook không hợp lệ");
        }
        if (data == null || data.get("orderCode") == null) {
            return;
        }
        String code = String.valueOf(payload.getOrDefault("code", data.getOrDefault("code", "")));
        if ("00".equals(code)) {
            long orderCode = Long.parseLong(String.valueOf(data.get("orderCode")));
            completePayment(orderCode);
        }
    }

    @Transactional
    public PassStatusResponse getStatus(User user, long orderCode) {
        PaymentTransaction tx = txRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch"));
        if (!tx.getUser().getId().equals(user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Không có quyền xem giao dịch này");
        }

        if (tx.getStatus() == PaymentStatus.PENDING) {
            String remoteStatus = payosClient.getPaymentStatus(orderCode);
            if ("PAID".equalsIgnoreCase(remoteStatus)) {
                completePayment(orderCode);
                tx = txRepository.findByOrderCode(orderCode).orElse(tx);
            } else if ("CANCELLED".equalsIgnoreCase(remoteStatus)) {
                tx.setStatus(PaymentStatus.CANCELLED);
                txRepository.save(tx);
            }
        }

        Instant validUntil = passRepository.findTopByUserIdOrderByValidUntilDesc(user.getId())
                .map(MonthlyPass::getValidUntil)
                .orElse(null);

        return new PassStatusResponse(tx.getOrderCode(), tx.getStatus().name(), validUntil);
    }

    @Transactional
    public PassStatusResponse mockPay(User user, long orderCode) {
        if (!payosClient.isMock()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Chỉ khả dụng ở chế độ PAYOS_MOCK");
        }
        PaymentTransaction tx = txRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch"));
        if (!tx.getUser().getId().equals(user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Không có quyền thao tác giao dịch này");
        }
        completePayment(orderCode);
        Instant validUntil = passRepository.findTopByUserIdOrderByValidUntilDesc(user.getId())
                .map(MonthlyPass::getValidUntil)
                .orElse(null);
        return new PassStatusResponse(orderCode, PaymentStatus.PAID.name(), validUntil);
    }

    @Transactional
    public void completePayment(long orderCode) {
        var txOpt = txRepository.findByOrderCodeForUpdate(orderCode);
        if (txOpt.isEmpty()) {
            // PayOS sends a signed test webhook (e.g., orderCode=123) when saving webhook URL
            return;
        }
        PaymentTransaction tx = txOpt.get();

        // Idempotent: if already PAID or CANCELLED, ignore duplicate webhook/poll
        if (tx.getStatus() != PaymentStatus.PENDING) {
            return;
        }

        Instant now = Instant.now();
        tx.setStatus(PaymentStatus.PAID);
        tx.setPaidAt(now);
        txRepository.save(tx);

        int durationDays = configService.getInt("pass_duration_days", 30);
        var latestPassOpt = passRepository.findTopByUserIdOrderByValidUntilDesc(tx.getUser().getId());

        MonthlyPass newPass = new MonthlyPass();
        newPass.setUser(tx.getUser());
        if (latestPassOpt.isPresent() && latestPassOpt.get().getValidUntil().isAfter(now)) {
            MonthlyPass old = latestPassOpt.get();
            newPass.setValidFrom(old.getValidFrom());
            newPass.setValidUntil(old.getValidUntil().plus(Duration.ofDays(durationDays)));
        } else {
            newPass.setValidFrom(now);
            newPass.setValidUntil(now.plus(Duration.ofDays(durationDays)));
        }
        passRepository.save(newPass);
    }

    @Transactional(readOnly = true)
    public PassMeResponse getMyPass(User user) {
        Instant now = Instant.now();
        var latestOpt = passRepository.findTopByUserIdOrderByValidUntilDesc(user.getId());
        boolean hasPass = latestOpt.isPresent() && latestOpt.get().getValidUntil().isAfter(now);
        Instant validFrom = latestOpt.map(MonthlyPass::getValidFrom).orElse(null);
        Instant validUntil = latestOpt.map(MonthlyPass::getValidUntil).orElse(null);
        long daysLeft = hasPass ? Math.max(1, Duration.between(now, validUntil).toDays()) : 0;

        Long pendingOrder = txRepository.findAllByUserIdAndStatus(user.getId(), PaymentStatus.PENDING)
                .stream()
                .findFirst()
                .map(PaymentTransaction::getOrderCode)
                .orElse(null);

        return new PassMeResponse(hasPass, validFrom, validUntil, daysLeft, pendingOrder);
    }
}
