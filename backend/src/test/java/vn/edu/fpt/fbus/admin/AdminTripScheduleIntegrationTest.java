package vn.edu.fpt.fbus.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.security.JwtService;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

@SpringBootTest
@AutoConfigureMockMvc
class AdminTripScheduleIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepo;
    @Autowired private JwtService jwtService;
    @Autowired private RouteRepository routeRepo;
    @Autowired private VehicleRepository vehicleRepo;
    @Autowired private TripRepository tripRepo;
    @Autowired private JdbcTemplate jdbcTemplate;

    private final List<UUID> createdTripIds = new ArrayList<>();

    @AfterEach
    void cleanup() {
        for (UUID tripId : createdTripIds) {
            jdbcTemplate.update("DELETE FROM audit_logs WHERE entity_id = ?", tripId);
            jdbcTemplate.update("DELETE FROM notifications WHERE trip_id = ?", tripId);
        }
        tripRepo.deleteAllById(createdTripIds);
    }

    @Test
    void adminCreateTripSucceedsAndRejectsOverlappingSameVehicle() throws Exception {
        User admin = userRepo.findByEmailIgnoreCase("admin@fpt.edu.vn").orElseThrow();
        String token = jwtService.generateToken(admin);

        var fb04 = routeRepo.findByCode("FB-04-IN").orElseThrow();
        var xe20 = vehicleRepo.findByVehicleCode("20").orElseThrow();
        Instant dep = Instant.now().plus(40, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MINUTES);

        String body1 = String.format(
                "{\"routeId\":\"%s\",\"vehicleId\":\"%s\",\"departureTime\":\"%s\",\"capacity\":29}",
                fb04.getId(), xe20.getId(), dep.toString());

        MvcResult res1 = mockMvc.perform(post("/api/trips")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body1))
                .andReturn();

        assertEquals(201, res1.getResponse().getStatus());
        JsonNode root = objectMapper.readTree(res1.getResponse().getContentAsString());
        createdTripIds.add(UUID.fromString(root.get("trip").get("id").asText()));

        // Overlapping 10 minutes later on the exact same vehicle Xe 20 must return 409 Conflict
        String body2 = String.format(
                "{\"routeId\":\"%s\",\"vehicleId\":\"%s\",\"departureTime\":\"%s\",\"capacity\":29}",
                fb04.getId(), xe20.getId(), dep.plus(10, ChronoUnit.MINUTES).toString());

        MvcResult res2 = mockMvc.perform(post("/api/trips")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body2))
                .andReturn();

        assertEquals(409, res2.getResponse().getStatus());
    }

    @Test
    @Transactional
    void adminPrepareDemoSucceedsWithoutTicketCodeCollision() throws Exception {
        User admin = userRepo.findByEmailIgnoreCase("admin@fpt.edu.vn").orElseThrow();
        String token = jwtService.generateToken(admin);

        MvcResult res = mockMvc.perform(post("/api/admin/demo/prepare")
                .header("Authorization", "Bearer " + token))
                .andReturn();

        assertEquals(200, res.getResponse().getStatus());

        MvcResult res2 = mockMvc.perform(post("/api/admin/demo/prepare")
                .header("Authorization", "Bearer " + token))
                .andReturn();

        assertEquals(200, res2.getResponse().getStatus());
    }
}
