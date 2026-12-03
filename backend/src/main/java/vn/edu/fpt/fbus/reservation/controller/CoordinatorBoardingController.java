package vn.edu.fpt.fbus.reservation.controller;

import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.reservation.dto.BoardingScanRequest;
import vn.edu.fpt.fbus.reservation.dto.BoardingScanResponse;
import vn.edu.fpt.fbus.reservation.dto.DepartStopRequest;
import vn.edu.fpt.fbus.reservation.dto.DepartStopResponse;
import vn.edu.fpt.fbus.reservation.dto.NoShowRequest;
import vn.edu.fpt.fbus.reservation.dto.RosterResponse;
import vn.edu.fpt.fbus.reservation.dto.RosterTripSummary;
import vn.edu.fpt.fbus.reservation.dto.WalkInRequest;
import vn.edu.fpt.fbus.reservation.service.BoardingService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/coordinator/trips/{id}")
public class CoordinatorBoardingController {

    private final BoardingService boardingService;

    public CoordinatorBoardingController(BoardingService boardingService) {
        this.boardingService = boardingService;
    }

    @GetMapping("/roster")
    public RosterResponse roster(@PathVariable UUID id) {
        return boardingService.getRoster(id);
    }

    @PostMapping("/boarding/open-demo")
    public RosterTripSummary openDemo(@PathVariable UUID id) {
        return boardingService.openDemoBoarding(id);
    }

    @PostMapping("/boarding/scan")
    public BoardingScanResponse scan(
            @PathVariable UUID id,
            @Valid @RequestBody BoardingScanRequest req) {
        return boardingService.scan(id, req.identifier());
    }

    @PostMapping("/boarding/no-show")
    public BoardingScanResponse noShow(
            @PathVariable UUID id,
            @Valid @RequestBody NoShowRequest req) {
        return boardingService.markNoShow(id, req.reservationId());
    }

    @PostMapping("/boarding/undo-no-show")
    public BoardingScanResponse undoNoShow(
            @PathVariable UUID id,
            @Valid @RequestBody NoShowRequest req) {
        return boardingService.undoNoShow(id, req.reservationId());
    }

    @PostMapping("/boarding/walk-in")
    public BoardingScanResponse walkIn(
            @PathVariable UUID id,
            @Valid @RequestBody WalkInRequest req) {
        boolean confirmCash = Boolean.TRUE.equals(req.confirmCashPaid());
        return boardingService.walkIn(
                id, req.studentId(), req.boardingStopOrder(), req.alightingStopOrder(), confirmCash);
    }

    @PostMapping("/boarding/cutoff")
    public DepartStopResponse cutoff(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) DepartStopRequest req) {
        Integer stopOrder = req != null ? req.stopOrder() : null;
        return boardingService.cutoffStop(coordinator, id, stopOrder);
    }

    @PostMapping("/depart-stop")
    public DepartStopResponse departStop(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) DepartStopRequest req) {
        Integer stopOrder = req != null ? req.stopOrder() : null;
        return boardingService.departStop(coordinator, id, stopOrder);
    }

    @PostMapping("/depart")
    public Map<String, Object> depart(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id) {
        return boardingService.depart(coordinator, id);
    }
}
