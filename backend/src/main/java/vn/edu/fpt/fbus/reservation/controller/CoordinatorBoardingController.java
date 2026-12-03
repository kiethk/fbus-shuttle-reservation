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
import vn.edu.fpt.fbus.reservation.dto.WalkInPayRequest;
import vn.edu.fpt.fbus.reservation.dto.WalkInRequest;
import vn.edu.fpt.fbus.reservation.service.BoardingService;
import vn.edu.fpt.fbus.trip.dto.TripResponse;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.service.BackupTripService;
import vn.edu.fpt.fbus.trip.service.CoordinatorAuthorizationService;
import vn.edu.fpt.fbus.trip.service.TripService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/coordinator/trips/{id}")
public class CoordinatorBoardingController {

    private final BoardingService boardingService;
    private final BackupTripService backupTripService;
    private final TripService tripService;
    private final CoordinatorAuthorizationService coordinatorAuthService;

    public CoordinatorBoardingController(
            BoardingService boardingService,
            BackupTripService backupTripService,
            TripService tripService,
            CoordinatorAuthorizationService coordinatorAuthService) {
        this.boardingService = boardingService;
        this.backupTripService = backupTripService;
        this.tripService = tripService;
        this.coordinatorAuthService = coordinatorAuthService;
    }

    @GetMapping("/roster")
    public RosterResponse roster(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.getRoster(id);
    }

    @PostMapping("/boarding/open-demo")
    public RosterTripSummary openDemo(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.openDemoBoarding(id);
    }

    @PostMapping("/boarding/scan")
    public BoardingScanResponse scan(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody BoardingScanRequest req) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.scan(id, req.identifier());
    }

    @PostMapping("/boarding/no-show")
    public BoardingScanResponse noShow(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody NoShowRequest req) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.markNoShow(id, req.reservationId());
    }

    @PostMapping("/boarding/undo-no-show")
    public BoardingScanResponse undoNoShow(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody NoShowRequest req) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.undoNoShow(id, req.reservationId());
    }

    @PostMapping("/boarding/walk-in")
    public BoardingScanResponse walkIn(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody WalkInRequest req) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.walkIn(id, req.studentId(), req.boardingStopOrder(), req.alightingStopOrder());
    }

    @PostMapping("/boarding/walk-in-pay")
    public Map<String, Object> walkInPay(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody WalkInPayRequest req) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.walkInPay(id, req);
    }

    @PostMapping("/depart-stop")
    public DepartStopResponse departStop(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) DepartStopRequest req) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        Integer stopOrder = req != null ? req.stopOrder() : null;
        return boardingService.departStop(coordinator, id, stopOrder);
    }

    @PostMapping("/depart")
    public Map<String, Object> depart(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        return boardingService.depart(coordinator, id);
    }

    @PostMapping("/backup")
    public Map<String, TripResponse> createBackup(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id) {
        coordinatorAuthService.assertCanManageTripId(coordinator, id);
        Trip backup = backupTripService.createManualBackupTrip(coordinator, id);
        return Map.of("trip", tripService.toTripResponse(backup));
    }
}
