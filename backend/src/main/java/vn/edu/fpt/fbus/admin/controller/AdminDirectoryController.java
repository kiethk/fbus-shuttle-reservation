package vn.edu.fpt.fbus.admin.controller;

import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.admin.dto.CreateLocationRequest;
import vn.edu.fpt.fbus.admin.dto.LocationResponse;
import vn.edu.fpt.fbus.admin.dto.PatchLocationRequest;
import vn.edu.fpt.fbus.admin.entity.SystemConfig;
import vn.edu.fpt.fbus.admin.repository.SystemConfigRepository;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
public class AdminDirectoryController {

    private final LocationRepository locationRepository;
    private final SystemConfigRepository systemConfigRepository;

    public AdminDirectoryController(
            LocationRepository locationRepository,
            SystemConfigRepository systemConfigRepository) {
        this.locationRepository = locationRepository;
        this.systemConfigRepository = systemConfigRepository;
    }

    @GetMapping("/locations")
    @Transactional(readOnly = true)
    public List<LocationResponse> listLocations() {
        return locationRepository.findAllByOrderByNameAsc().stream()
                .map(AdminDirectoryController::toLocationResponse)
                .toList();
    }

    @PostMapping("/locations")
    @Transactional
    public ResponseEntity<LocationResponse> createLocation(@Valid @RequestBody CreateLocationRequest request) {
        String name = request.name().trim();
        if (name.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên địa điểm phải có từ 2 đến 100 ký tự");
        }
        if (locationRepository.existsByNameIgnoreCase(name)) {
            throw new ApiException(HttpStatus.CONFLICT, "Tên địa điểm đã tồn tại");
        }

        Location location = new Location();
        location.setName(name);
        location.setKind(request.kind());
        location.setAddressNote(normalizeOptionalText(request.addressNote()));
        location.setMapsUrl(validateMapsUrl(request.mapsUrl()));
        location.setActive(request.active() == null || request.active());
        try {
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(toLocationResponse(locationRepository.saveAndFlush(location)));
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "Tên địa điểm đã tồn tại");
        }
    }

    @PatchMapping("/locations/{id}")
    @Transactional
    public LocationResponse patchLocation(
            @PathVariable UUID id, @Valid @RequestBody PatchLocationRequest request) {
        Location location = locationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy địa điểm"));

        if (request.name() != null) {
            String name = request.name().trim();
            if (name.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Tên địa điểm phải có từ 2 đến 100 ký tự");
            }
            if (locationRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
                throw new ApiException(HttpStatus.CONFLICT, "Tên địa điểm đã tồn tại");
            }
            location.setName(name);
        }
        if (request.kind() != null) {
            location.setKind(request.kind());
        }
        if (request.addressNote() != null) {
            location.setAddressNote(normalizeOptionalText(request.addressNote()));
        }
        if (request.mapsUrl() != null) {
            location.setMapsUrl(validateMapsUrl(request.mapsUrl()));
        }
        if (request.active() != null) {
            location.setActive(request.active());
        }

        try {
            return toLocationResponse(locationRepository.saveAndFlush(location));
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "Tên địa điểm đã tồn tại");
        }
    }

    @GetMapping("/configs")
    @Transactional(readOnly = true)
    public Map<String, Map<String, String>> getConfigs() {
        return Map.of("configs", configValues());
    }

    @PatchMapping("/configs")
    @Transactional
    public Map<String, Map<String, String>> patchConfigs(@RequestBody Map<String, String> updates) {
        if (updates == null || updates.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng cung cấp cấu hình cần cập nhật");
        }

        List<SystemConfig> configs = systemConfigRepository.findAll();
        Map<String, SystemConfig> byKey = new LinkedHashMap<>();
        configs.forEach(config -> byKey.put(config.getKey(), config));

        for (Map.Entry<String, String> update : updates.entrySet()) {
            SystemConfig config = byKey.get(update.getKey());
            if (config == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Khóa cấu hình không hợp lệ: " + update.getKey());
            }
            String value = update.getValue() == null ? "" : update.getValue().trim();
            try {
                if (Integer.parseInt(value) <= 0) {
                    throw new NumberFormatException();
                }
            } catch (NumberFormatException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Giá trị cấu hình phải là số nguyên dương");
            }
            config.setValue(value);
        }

        systemConfigRepository.saveAll(byKey.values());
        return Map.of("configs", configValues());
    }

    private Map<String, String> configValues() {
        Map<String, String> values = new LinkedHashMap<>();
        systemConfigRepository.findAll().forEach(config -> values.put(config.getKey(), config.getValue()));
        return values;
    }

    private String validateMapsUrl(String value) {
        String normalized = normalizeOptionalText(value);
        if (normalized == null) {
            return null;
        }
        try {
            URI uri = URI.create(normalized);
            if (uri.getScheme() == null
                    || !Set.of("http", "https").contains(uri.getScheme().toLowerCase())
                    || uri.getHost() == null) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Maps URL phải là địa chỉ HTTP hoặc HTTPS hợp lệ");
        }
        return normalized;
    }

    private String normalizeOptionalText(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private static LocationResponse toLocationResponse(Location location) {
        return new LocationResponse(
                location.getId(),
                location.getName(),
                location.getKind(),
                location.getAddressNote(),
                location.getMapsUrl(),
                location.isActive(),
                location.getCreatedAt());
    }
}
