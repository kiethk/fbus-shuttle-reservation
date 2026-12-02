package vn.edu.fpt.fbus.routing;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import vn.edu.fpt.fbus.routing.dto.RoutingOptionItem;
import vn.edu.fpt.fbus.routing.dto.RoutingSuggestResponse;
import vn.edu.fpt.fbus.routing.service.RoutingService;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.LocalDate;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class RoutingServiceTest {

    @Autowired private RoutingService routingService;
    @Autowired private LocationRepository locationRepo;
    @Autowired private UserRepository userRepo;

    @Test
    void q1ToFptuReturnsThreeTradeoffOptionsIncludingMetroCombination() {
        User student = userRepo.findByEmailIgnoreCase("demo.student01@fpt.edu.vn").orElseThrow();
        Location q1 = locationRepo.findAllByActiveTrueOrderByNameAsc().stream()
                .filter(l -> l.getName().contains("Công viên 23/9"))
                .findFirst().orElseThrow();
        Location fptu = locationRepo.findAllByActiveTrueOrderByNameAsc().stream()
                .filter(l -> "FPTU Campus".equalsIgnoreCase(l.getName()))
                .findFirst().orElseThrow();

        String tomorrow = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(1).toString();
        RoutingSuggestResponse res = routingService.suggest(student, q1.getId(), fptu.getId(), null, null, tomorrow);

        assertFalse(res.outOfServiceArea());
        assertTrue(res.options().size() >= 2 && res.options().size() <= 3);
        RoutingOptionItem metroOpt = res.options().stream()
                .filter(o -> "BALANCED_MULTIMODAL".equals(o.strategy()))
                .findFirst().orElseThrow();
        assertTrue(metroOpt.includesMetro(), "3rd option should combine Metro Line 1 + F-BUS Feeder");
        assertTrue(metroOpt.legs().stream().anyMatch(l -> "METRO".equals(l.mode())));
        assertTrue(metroOpt.legs().stream().anyMatch(l -> "FBUS".equals(l.mode())));
    }

    @Test
    void virtualStartNearThaoDienAndOutOfBoundsWarning() {
        User student = userRepo.findByEmailIgnoreCase("demo.student01@fpt.edu.vn").orElseThrow();
        Location fptu = locationRepo.findAllByActiveTrueOrderByNameAsc().stream()
                .filter(l -> "FPTU Campus".equalsIgnoreCase(l.getName()))
                .findFirst().orElseThrow();
        String tomorrow = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(1).toString();

        // Near Ga Metro Thảo Điền (~560m from Thảo Điền, ~1.05km from An Phú) -> WALK or ACCESS
        RoutingSuggestResponse nearRes = routingService.suggest(student, null, fptu.getId(), 10.8055, 106.7345, tomorrow);
        assertFalse(nearRes.outOfServiceArea());
        assertFalse(nearRes.options().isEmpty());
        String firstLegMode = nearRes.options().getFirst().legs().getFirst().mode();
        assertTrue(firstLegMode.equals("WALK") || firstLegMode.equals("ACCESS"));

        // Hanoi coordinates (> 1000km away) -> outOfServiceArea = true
        RoutingSuggestResponse farRes = routingService.suggest(student, null, fptu.getId(), 21.0285, 105.8542, tomorrow);
        assertTrue(farRes.outOfServiceArea());
        assertTrue(farRes.options().isEmpty());
    }
}
