package vn.edu.fpt.fbus.admin.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.admin.dto.CreateCoordinatorRequest;
import vn.edu.fpt.fbus.admin.dto.UpdateCoordinatorStatusRequest;
import vn.edu.fpt.fbus.auth.dto.UserSummary;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.trip.entity.CoordinatorRoute;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.enums.RouteMode;
import vn.edu.fpt.fbus.trip.repository.CoordinatorRouteRepository;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/coordinators")
public class AdminCoordinatorController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final CoordinatorRouteRepository coordinatorRouteRepo;
    private final RouteRepository routeRepo;

    public AdminCoordinatorController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            CoordinatorRouteRepository coordinatorRouteRepo,
            RouteRepository routeRepo) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.coordinatorRouteRepo = coordinatorRouteRepo;
        this.routeRepo = routeRepo;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<Map<String, Object>> list() {
        List<User> coordinators = userRepository.findAllByRoleOrderByCreatedAtDesc(UserRole.COORDINATOR);
        List<UUID> ids = coordinators.stream().map(User::getId).toList();

        Map<UUID, Route> routeById = new HashMap<>();
        for (Route r : routeRepo.findAllByActiveTrueAndModeOrderByCodeAsc(RouteMode.FBUS)) {
            routeById.put(r.getId(), r);
        }

        Map<UUID, List<UUID>> assignedIdsByCoord = new HashMap<>();
        if (!ids.isEmpty()) {
            for (CoordinatorRoute cr : coordinatorRouteRepo.findByCoordinatorIdIn(ids)) {
                assignedIdsByCoord.computeIfAbsent(cr.getCoordinatorId(), k -> new ArrayList<>())
                        .add(cr.getRouteId());
            }
        }

        return coordinators.stream().map(c -> {
            List<UUID> routeIds = assignedIdsByCoord.getOrDefault(c.getId(), List.of());
            List<String> routeCodes = routeIds.stream()
                    .map(routeById::get)
                    .filter(r -> r != null)
                    .map(Route::getCode)
                    .sorted()
                    .toList();
            return toCoordinatorPayload(c, routeIds, routeCodes);
        }).toList();
    }

    @GetMapping("/routes")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAssignableRoutes() {
        return routeRepo.findAllByActiveTrueAndModeOrderByCodeAsc(RouteMode.FBUS).stream()
                .map(r -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", r.getId());
                    m.put("code", r.getCode());
                    m.put("name", r.getName());
                    return m;
                })
                .toList();
    }

    @PostMapping
    @Transactional
    public ResponseEntity<Map<String, Object>> create(@Valid @RequestBody CreateCoordinatorRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email đã tồn tại trong hệ thống");
        }
        User coord = new User();
        coord.setEmail(normalizedEmail);
        coord.setFullName(req.fullName().trim());
        coord.setPasswordHash(passwordEncoder.encode(req.password()));
        coord.setRole(UserRole.COORDINATOR);
        coord.setEmailVerified(true);
        coord.setActive(true);
        userRepository.save(coord);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(toCoordinatorPayload(coord, List.of(), List.of()));
    }

    @PatchMapping("/{id}/status")
    @Transactional
    public UserSummary updateStatus(@PathVariable UUID id, @Valid @RequestBody UpdateCoordinatorStatusRequest req) {
        User coord = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy điều phối viên"));
        if (coord.getRole() != UserRole.COORDINATOR) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ được cập nhật tài khoản Điều phối viên");
        }
        coord.setActive(req.active());
        userRepository.save(coord);
        return UserSummary.from(coord);
    }

    public record AssignRoutesRequest(List<UUID> routeIds) {}

    @PutMapping("/{id}/routes")
    @Transactional
    public Map<String, Object> assignRoutes(@PathVariable UUID id, @RequestBody AssignRoutesRequest req) {
        User coord = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy điều phối viên"));
        if (coord.getRole() != UserRole.COORDINATOR) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ được phân công tuyến cho Điều phối viên");
        }

        Set<UUID> uniqueIds = new LinkedHashSet<>(req != null && req.routeIds() != null ? req.routeIds() : List.of());
        Map<UUID, Route> validRoutes = new HashMap<>();
        for (Route r : routeRepo.findAllById(uniqueIds)) {
            if (r.isActive() && r.getMode() == RouteMode.FBUS) {
                validRoutes.put(r.getId(), r);
            }
        }

        coordinatorRouteRepo.deleteByCoordinatorId(id);
        coordinatorRouteRepo.flush();

        List<UUID> savedIds = new ArrayList<>();
        for (UUID routeId : uniqueIds) {
            if (validRoutes.containsKey(routeId)) {
                coordinatorRouteRepo.save(new CoordinatorRoute(id, routeId));
                savedIds.add(routeId);
            }
        }

        List<String> savedCodes = savedIds.stream()
                .map(validRoutes::get)
                .map(Route::getCode)
                .sorted()
                .toList();

        return toCoordinatorPayload(coord, savedIds, savedCodes);
    }

    private Map<String, Object> toCoordinatorPayload(User c, List<UUID> routeIds, List<String> routeCodes) {
        UserSummary base = UserSummary.from(c);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", base.id());
        map.put("email", base.email());
        map.put("fullName", base.fullName());
        map.put("studentId", base.studentId());
        map.put("role", base.role());
        map.put("strikeCount", base.strikeCount());
        map.put("lockedUntil", base.lockedUntil());
        map.put("active", base.active());
        map.put("assignedRouteIds", routeIds);
        map.put("assignedRouteCodes", routeCodes);
        return map;
    }
}
