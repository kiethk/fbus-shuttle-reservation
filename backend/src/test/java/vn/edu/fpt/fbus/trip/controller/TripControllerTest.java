package vn.edu.fpt.fbus.trip.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.edu.fpt.fbus.trip.service.TripSearchService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.UUID;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class TripControllerTest {

    @Mock private TripSearchService tripSearchService;

    @Test
    void invalidOriginIdFallsBackToAllLocations() {
        User user = mock(User.class);

        new TripController(tripSearchService).search(user, "2026-12-01", "not-a-uuid");

        verify(tripSearchService).search("2026-12-01", (UUID) null, user);
    }
}
