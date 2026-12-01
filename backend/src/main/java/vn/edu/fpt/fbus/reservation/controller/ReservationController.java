package vn.edu.fpt.fbus.reservation.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.reservation.dto.BookReservationRequest;
import vn.edu.fpt.fbus.reservation.dto.CancelReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.ReservationResponse;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {

    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> book(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody BookReservationRequest req) {
        ReservationResponse res = reservationService.book(user, req.tripId());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("reservation", res));
    }

    @PostMapping("/{id}/cancel")
    public CancelReservationResponse cancel(
            @AuthenticationPrincipal User user,
            @PathVariable UUID id) {
        return reservationService.cancel(user, id);
    }
}
