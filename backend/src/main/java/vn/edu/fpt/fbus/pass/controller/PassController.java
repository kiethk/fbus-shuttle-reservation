package vn.edu.fpt.fbus.pass.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.pass.dto.CheckoutResponse;
import vn.edu.fpt.fbus.pass.dto.PassCheckoutRequest;
import vn.edu.fpt.fbus.pass.dto.PassMeResponse;
import vn.edu.fpt.fbus.pass.dto.PassStatusResponse;
import vn.edu.fpt.fbus.pass.service.PassService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.Map;

@RestController
@RequestMapping("/api/passes")
public class PassController {

    private final PassService passService;

    public PassController(PassService passService) {
        this.passService = passService;
    }

    @PostMapping("/checkout")
    public CheckoutResponse checkout(
            @AuthenticationPrincipal User user,
            @RequestBody(required = false) PassCheckoutRequest req) {
        String plan = (req != null && req.plan() != null) ? req.plan() : "MONTHLY";
        return passService.checkout(user, plan);
    }

    @GetMapping("/webhook")
    public ResponseEntity<Map<String, Boolean>> webhookPing() {
        return ResponseEntity.ok(Map.of("success", true));
    }

    @PostMapping("/webhook")
    public ResponseEntity<Map<String, Boolean>> webhook(@RequestBody Map<String, Object> payload) {
        passService.handleWebhook(payload);
        return ResponseEntity.ok(Map.of("success", true));
    }

    @GetMapping("/status/{orderCode}")
    public PassStatusResponse status(
            @AuthenticationPrincipal User user,
            @PathVariable long orderCode) {
        return passService.getStatus(user, orderCode);
    }

    @PostMapping("/mock-pay/{orderCode}")
    public PassStatusResponse mockPay(
            @AuthenticationPrincipal User user,
            @PathVariable long orderCode) {
        return passService.mockPay(user, orderCode);
    }

    @GetMapping("/me")
    public PassMeResponse me(@AuthenticationPrincipal User user) {
        return passService.getMyPass(user);
    }
}
