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
import vn.edu.fpt.fbus.trip.entity.CoordinatorVehicle;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.repository.CoordinatorVehicleRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.util.ArrayList;
import java.util.Comparator;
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
    private final CoordinatorVehicleRepository coordinatorVehicleRepo;
    private final VehicleRepository vehicleRepo;

    public AdminCoordinatorController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            CoordinatorVehicleRepository coordinatorVehicleRepo,
            VehicleRepository vehicleRepo) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.coordinatorVehicleRepo = coordinatorVehicleRepo;
        this.vehicleRepo = vehicleRepo;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<Map<String, Object>> list() {
        List<User> coordinators = userRepository.findAllByRoleOrderByCreatedAtDesc(UserRole.COORDINATOR);
        List<UUID> ids = coordinators.stream().map(User::getId).toList();

        Map<UUID, Vehicle> vehicleById = new HashMap<>();
        for (Vehicle v : vehicleRepo.findAllByActiveTrueOrderByVehicleCodeAsc()) {
            vehicleById.put(v.getId(), v);
        }

        Map<UUID, List<UUID>> assignedIdsByCoord = new HashMap<>();
        if (!ids.isEmpty()) {
            for (CoordinatorVehicle cv : coordinatorVehicleRepo.findByCoordinatorIdIn(ids)) {
                assignedIdsByCoord.computeIfAbsent(cv.getCoordinatorId(), k -> new ArrayList<>())
                        .add(cv.getVehicleId());
            }
        }

        return coordinators.stream().map(c -> {
            List<UUID> vehicleIds = assignedIdsByCoord.getOrDefault(c.getId(), List.of());
            List<Vehicle> assignedVehicles = vehicleIds.stream()
                    .map(vehicleById::get)
                    .filter(v -> v != null)
                    .sorted(Comparator.comparing(Vehicle::getVehicleCode))
                    .toList();
            return toCoordinatorPayload(c, vehicleIds, assignedVehicles);
        }).toList();
    }

    @GetMapping("/vehicles")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAssignableVehicles() {
        return vehicleRepo.findAllByActiveTrueOrderByVehicleCodeAsc().stream()
                .map(v -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", v.getId());
                    m.put("vehicleCode", v.getVehicleCode());
                    m.put("licensePlate", v.getLicensePlate());
                    m.put("capacity", v.getCapacity());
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

    public record AssignVehiclesRequest(List<UUID> vehicleIds) {}

    @PutMapping("/{id}/vehicles")
    @Transactional
    public Map<String, Object> assignVehicles(@PathVariable UUID id, @RequestBody AssignVehiclesRequest req) {
        User coord = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy điều phối viên"));
        if (coord.getRole() != UserRole.COORDINATOR) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ được phân công xe cho Điều phối viên");
        }

        Set<UUID> uniqueIds = new LinkedHashSet<>(req != null && req.vehicleIds() != null ? req.vehicleIds() : List.of());
        Map<UUID, Vehicle> validVehicles = new HashMap<>();
        for (Vehicle v : vehicleRepo.findAllById(uniqueIds)) {
            if (v.isActive()) {
                validVehicles.put(v.getId(), v);
            }
        }

        coordinatorVehicleRepo.deleteByCoordinatorId(id);
        coordinatorVehicleRepo.flush();

        List<UUID> savedIds = new ArrayList<>();
        for (UUID vehicleId : uniqueIds) {
            if (validVehicles.containsKey(vehicleId)) {
                coordinatorVehicleRepo.save(new CoordinatorVehicle(id, vehicleId));
                savedIds.add(vehicleId);
            }
        }

        List<Vehicle> savedVehicles = savedIds.stream()
                .map(validVehicles::get)
                .sorted(Comparator.comparing(Vehicle::getVehicleCode))
                .toList();

        return toCoordinatorPayload(coord, savedIds, savedVehicles);
    }

    private Map<String, Object> toCoordinatorPayload(User c, List<UUID> vehicleIds, List<Vehicle> vehicles) {
        UserSummary base = UserSummary.from(c);
        List<String> vehicleCodes = vehicles.stream().map(Vehicle::getVehicleCode).toList();
        List<String> vehicleLabels = vehicles.stream()
                .map(v -> "Xe " + v.getVehicleCode() + " (" + v.getLicensePlate() + ")")
                .toList();

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", base.id());
        map.put("email", base.email());
        map.put("fullName", base.fullName());
        map.put("studentId", base.studentId());
        map.put("role", base.role());
        map.put("strikeCount", base.strikeCount());
        map.put("lockedUntil", base.lockedUntil());
        map.put("active", base.active());
        map.put("assignedVehicleIds", vehicleIds);
        map.put("assignedVehicleCodes", vehicleCodes);
        map.put("assignedVehicleLabels", vehicleLabels);
        return map;
    }
}
