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
import vn.edu.fpt.fbus.notification.service.NotificationService;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class PassService {

    private final MonthlyPassRepository passRepository;
    private final PaymentTransactionRepository txRepository;
    private final ReservationRepository reservationRepository;
    private final SystemConfigService configService;
    private final PayosClient payosClient;
    private final NotificationService notificationService;
    private final ReservationService reservationService;

    public PassService(
            MonthlyPassRepository passRepository,
            PaymentTransactionRepository txRepository,
            ReservationRepository reservationRepository,
            SystemConfigService configService,
            PayosClient payosClient,
            NotificationService notificationService,
            ReservationService reservationService) {
        this.passRepository = passRepository;
        this.txRepository = txRepository;
        this.reservationRepository = reservationRepository;
        this.configService = configService;
        this.payosClient = payosClient;
        this.notificationService = notificationService;
        this.reservationService = reservationService;
    }

    @Transactional
    public CheckoutResponse checkout(User user) {
        return checkout(user, "MONTHLY");
    }

    @Transactional
    public CheckoutResponse checkout(User user, String plan) {
        boolean isWeekly = "WEEKLY".equalsIgnoreCase(plan);
        String purpose = isWeekly ? "WEEKLY_PASS" : "MONTHLY_PASS";
        int price = isWeekly
                ? configService.getInt("weekly_pass_price", 15000)
                : configService.getInt("pass_price", 50000);

        cancelOldPendingTransactions(user.getId());

        long orderCode = System.currentTimeMillis();
        String desc = "FBUS " + (isWeekly ? "WK " : "MO ") + (user.getStudentId() != null ? user.getStudentId() : "PASS");

        CreateLinkResult link = payosClient.createPaymentLink(orderCode, price, desc);

        PaymentTransaction tx = new PaymentTransaction();
        tx.setUser(user);
        tx.setOrderCode(orderCode);
        tx.setAmount(price);
        tx.setStatus(PaymentStatus.PENDING);
        tx.setPurpose(purpose);
        tx.setCheckoutUrl(link.checkoutUrl());
        txRepository.save(tx);

        return new CheckoutResponse(orderCode, price, link.checkoutUrl(), link.qrCode(), payosClient.isMock());
    }

    @Transactional
    public CheckoutResponse checkoutSingleTrip(User user, UUID reservationId) {
        Reservation reservation = reservationRepository.findByIdAndUserIdForUpdate(reservationId, user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy vé"));
        if (reservation.getStatus() != ReservationStatus.PENDING_PAYMENT) {
            throw new ApiException(HttpStatus.CONFLICT, "Vé không ở trạng thái chờ thanh toán");
        }
        if (reservation.getPaymentExpiresAt() != null && reservation.getPaymentExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.GONE, "Đã quá hạn giữ chỗ thanh toán, vui lòng đặt lại");
        }

        cancelOldPendingTransactions(user.getId());

        int price = configService.getInt("single_trip_price", 7000);
        long orderCode = System.currentTimeMillis();
        String desc = "FBUS " + reservation.getTicketCode();
        CreateLinkResult link = payosClient.createPaymentLink(orderCode, price, desc);

        PaymentTransaction tx = new PaymentTransaction();
        tx.setUser(user);
        tx.setOrderCode(orderCode);
        tx.setAmount(price);
        tx.setStatus(PaymentStatus.PENDING);
        tx.setPurpose("SINGLE_TRIP");
        tx.setReservation(reservation);
        tx.setCheckoutUrl(link.checkoutUrl());
        txRepository.save(tx);

        return new CheckoutResponse(orderCode, price, link.checkoutUrl(), link.qrCode(), payosClient.isMock());
    }

    @Transactional
    public CheckoutResponse checkoutSingleTripBooking(
            User user,
            UUID tripId,
            int boardingOrder,
            int alightingOrder) {
        cancelOldPendingTransactions(user.getId());

        int price = configService.getInt("single_trip_price", 7000);
        long orderCode = System.currentTimeMillis();
        String desc = "FBUS VE LUOT";
        CreateLinkResult link = payosClient.createPaymentLink(orderCode, price, desc);

        PaymentTransaction tx = new PaymentTransaction();
        tx.setUser(user);
        tx.setOrderCode(orderCode);
        tx.setAmount(price);
        tx.setStatus(PaymentStatus.PENDING);
        tx.setPurpose("SINGLE_TRIP_BOOKING");
        tx.setTripId(tripId);
        tx.setBoardingStopOrder(boardingOrder);
        tx.setAlightingStopOrder(alightingOrder);
        tx.setCheckoutUrl(link.checkoutUrl());
        txRepository.save(tx);

        return new CheckoutResponse(orderCode, price, link.checkoutUrl(), link.qrCode(), payosClient.isMock());
    }

    private void cancelOldPendingTransactions(UUID userId) {
        List<PaymentTransaction> oldPending = txRepository.findAllByUserIdAndStatus(userId, PaymentStatus.PENDING);
        for (PaymentTransaction old : oldPending) {
            old.setStatus(PaymentStatus.CANCELLED);
            txRepository.save(old);
            payosClient.cancelPaymentLink(old.getOrderCode());
        }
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
        boolean canAccess = tx.getUser().getId().equals(user.getId())
                || (user.getRole() == UserRole.COORDINATOR && "SINGLE_TRIP".equalsIgnoreCase(tx.getPurpose()));
        if (!canAccess) {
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
        String ticketCode = tx.getReservation() != null ? tx.getReservation().getTicketCode() : null;

        return new PassStatusResponse(tx.getOrderCode(), tx.getStatus().name(), validUntil, ticketCode);
    }

    @Transactional
    public PassStatusResponse mockPay(User user, long orderCode) {
        if (!payosClient.isMock()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Chỉ khả dụng ở chế độ PAYOS_MOCK");
        }
        PaymentTransaction tx = txRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch"));
        boolean canAccess = tx.getUser().getId().equals(user.getId())
                || (user.getRole() == UserRole.COORDINATOR && "SINGLE_TRIP".equalsIgnoreCase(tx.getPurpose()));
        if (!canAccess) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Không có quyền thao tác giao dịch này");
        }
        completePayment(orderCode);
        tx = txRepository.findByOrderCode(orderCode).orElse(tx);
        Instant validUntil = passRepository.findTopByUserIdOrderByValidUntilDesc(user.getId())
                .map(MonthlyPass::getValidUntil)
                .orElse(null);
        String ticketCode = tx.getReservation() != null ? tx.getReservation().getTicketCode() : null;
        return new PassStatusResponse(orderCode, PaymentStatus.PAID.name(), validUntil, ticketCode);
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

        if ("SINGLE_TRIP_BOOKING".equalsIgnoreCase(tx.getPurpose()) && tx.getTripId() != null) {
            int bOrder = tx.getBoardingStopOrder() != null ? tx.getBoardingStopOrder() : 1;
            int aOrder = tx.getAlightingStopOrder() != null ? tx.getAlightingStopOrder() : 2;
            Reservation created = reservationService.finalizeQrPaidBooking(
                    tx.getUser(), tx.getTripId(), bOrder, aOrder, tx.getAmount());
            if (created != null) {
                tx.setReservation(created);
                txRepository.save(tx);
            }
            return;
        }

        if ("SINGLE_TRIP".equalsIgnoreCase(tx.getPurpose()) && tx.getReservation() != null) {
            Reservation res = reservationRepository.findByIdForUpdate(tx.getReservation().getId()).orElse(null);
            if (res != null && res.getStatus() == ReservationStatus.PENDING_PAYMENT) {
                res.setStatus(ReservationStatus.CONFIRMED);
                res.setPaidAmount(tx.getAmount());
                res.setPaymentExpiresAt(null);
                reservationRepository.save(res);

                notificationService.createInApp(
                        tx.getUser(),
                        res.getTrip(),
                        "SINGLE_TRIP_PAID",
                        "Thanh toán vé lượt thành công!",
                        "Vé " + res.getTicketCode() + " đã được xác nhận chỗ ngồi."
                );
            }
            return;
        }

        int durationDays = "WEEKLY_PASS".equalsIgnoreCase(tx.getPurpose())
                ? configService.getInt("weekly_pass_duration_days", 7)
                : configService.getInt("pass_duration_days", 30);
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
