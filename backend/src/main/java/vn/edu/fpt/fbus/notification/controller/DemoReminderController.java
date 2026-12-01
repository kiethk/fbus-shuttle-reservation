package vn.edu.fpt.fbus.notification.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.notification.dto.TriggerReminderRequest;
import vn.edu.fpt.fbus.notification.service.ReminderSchedulerService;

import java.util.Map;

@RestController
@RequestMapping("/api/demo")
public class DemoReminderController {

    private final ReminderSchedulerService reminderSchedulerService;

    public DemoReminderController(ReminderSchedulerService reminderSchedulerService) {
        this.reminderSchedulerService = reminderSchedulerService;
    }

    @PostMapping("/trigger-reminders")
    public Map<String, Object> triggerReminders(@Valid @RequestBody TriggerReminderRequest req) {
        int sentCount = reminderSchedulerService.triggerDemoReminders(req.tripId(), req.type());
        return Map.of(
                "type", req.type(),
                "sentCount", sentCount
        );
    }
}
