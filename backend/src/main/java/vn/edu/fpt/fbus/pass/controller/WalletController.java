package vn.edu.fpt.fbus.pass.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.pass.dto.WalletMeResponse;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

@RestController
@RequestMapping("/api/wallet")
public class WalletController {

    private final UserRepository userRepository;

    public WalletController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/me")
    public WalletMeResponse me(@AuthenticationPrincipal User authUser) {
        int balance = userRepository.findById(authUser.getId())
                .map(User::getWalletBalance)
                .orElse(0);
        return new WalletMeResponse(balance);
    }
}
