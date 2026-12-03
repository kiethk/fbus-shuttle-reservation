package vn.edu.fpt.fbus.reservation.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.pass.dto.CheckoutResponse;
import vn.edu.fpt.fbus.pass.service.PassService;
import vn.edu.fpt.fbus.reservation.dto.BookReservationRequest;
import vn.edu.fpt.fbus.reservation.dto.CancelReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.MyReservationItem;
import vn.edu.fpt.fbus.reservation.dto.ReservationResponse;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {

    private final ReservationService reservationService;
    private final PassService passService;

    public ReservationController(ReservationService reservationService, PassService passService) {
        this.reservationService = reservationService;
        this.passService = passService;
    }

    @GetMapping("/my")
    public Map<String, List<MyReservationItem>> my(
            @AuthenticationPrincipal User user,
            @RequestParam(defaultValue = "active") String tab) {
        return Map.of("reservations", reservationService.getMyReservations(user, tab));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> book(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody BookReservationRequest req) {
        ReservationResponse res = reservationService.book(
                user, req.tripId(), req.boardingStopOrder(), req.alightingStopOrder(), req.paymentMethod());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("reservation", res));
    }

    @PostMapping("/qr-checkout")
    public CheckoutResponse qrCheckout(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody BookReservationRequest req) {
        int[] stops = reservationService.validateForQrBooking(
                user, req.tripId(), req.boardingStopOrder(), req.alightingStopOrder());
        return passService.checkoutSingleTripBooking(user, req.tripId(), stops[0], stops[1]);
    }

    @PostMapping("/{id}/pay")
    public CheckoutResponse paySingleTrip(
            @AuthenticationPrincipal User user,
            @PathVariable UUID id) {
        return passService.checkoutSingleTrip(user, id);
    }

    @PostMapping("/{id}/cancel")
    public CancelReservationResponse cancel(
            @AuthenticationPrincipal User user,
            @PathVariable UUID id) {
        return reservationService.cancel(user, id);
    }
}
