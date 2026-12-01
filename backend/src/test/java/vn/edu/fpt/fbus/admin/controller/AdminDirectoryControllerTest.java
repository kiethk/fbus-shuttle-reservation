package vn.edu.fpt.fbus.admin.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.edu.fpt.fbus.admin.dto.CreateLocationRequest;
import vn.edu.fpt.fbus.admin.entity.SystemConfig;
import vn.edu.fpt.fbus.admin.repository.SystemConfigRepository;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.enums.LocationKind;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminDirectoryControllerTest {

    @Mock private LocationRepository locationRepository;
    @Mock private SystemConfigRepository systemConfigRepository;

    private AdminDirectoryController controller;

    @BeforeEach
    void setUp() {
        controller = new AdminDirectoryController(locationRepository, systemConfigRepository);
    }

    @Test
    void createLocationRejectsDuplicateNamesIgnoringCase() {
        when(locationRepository.existsByNameIgnoreCase("KTX Khu A")).thenReturn(true);

        ApiException error = assertThrows(ApiException.class, () -> controller.createLocation(
                new CreateLocationRequest("KTX Khu A", LocationKind.PICKUP_POINT, null, null, null)));

        assertEquals(409, error.getStatus().value());
        verify(locationRepository, never()).saveAndFlush(any(Location.class));
    }

    @Test
    void createLocationRejectsInvalidMapsUrl() {
        when(locationRepository.existsByNameIgnoreCase("Điểm đón mới")).thenReturn(false);

        ApiException error = assertThrows(ApiException.class, () -> controller.createLocation(
                new CreateLocationRequest(
                        "Điểm đón mới", LocationKind.PICKUP_POINT, null, "javascript:alert(1)", null)));

        assertEquals(400, error.getStatus().value());
        verify(locationRepository, never()).saveAndFlush(any(Location.class));
    }

    @Test
    void patchConfigsOnlyChangesKnownPositiveIntegerValues() {
        SystemConfig config = new SystemConfig();
        config.setKey("pass_price");
        config.setValue("50000");
        when(systemConfigRepository.findAll()).thenReturn(List.of(config));

        var result = controller.patchConfigs(Map.of("pass_price", "75000"));

        assertEquals("75000", result.get("configs").get("pass_price"));
        verify(systemConfigRepository).saveAll(any());
    }

    @Test
    void patchConfigsRejectsUnknownKeysAndInvalidNumbers() {
        SystemConfig config = new SystemConfig();
        config.setKey("pass_price");
        config.setValue("50000");
        when(systemConfigRepository.findAll()).thenReturn(List.of(config));

        ApiException unknown = assertThrows(ApiException.class,
                () -> controller.patchConfigs(Map.of("unknown", "10")));
        ApiException invalid = assertThrows(ApiException.class,
                () -> controller.patchConfigs(Map.of("pass_price", "0")));

        assertEquals(400, unknown.getStatus().value());
        assertEquals(400, invalid.getStatus().value());
        verify(systemConfigRepository, never()).saveAll(any());
    }
}
