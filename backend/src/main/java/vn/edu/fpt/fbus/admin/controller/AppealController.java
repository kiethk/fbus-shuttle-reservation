package vn.edu.fpt.fbus.admin.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.admin.dto.AppealItem;
import vn.edu.fpt.fbus.admin.dto.CreateAppealRequest;
import vn.edu.fpt.fbus.admin.entity.StrikeAppeal;
import vn.edu.fpt.fbus.admin.enums.AppealStatus;
import vn.edu.fpt.fbus.admin.repository.StrikeAppealRepository;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/appeals")
public class AppealController {

    private final StrikeAppealRepository appealRepo;
    private final UserRepository userRepo;

    public AppealController(StrikeAppealRepository appealRepo, UserRepository userRepo) {
        this.appealRepo = appealRepo;
        this.userRepo = userRepo;
    }

    @PostMapping
    @Transactional
    public ResponseEntity<AppealItem> submit(
            @AuthenticationPrincipal User authUser,
            @Valid @RequestBody CreateAppealRequest req) {
        User user = userRepo.findById(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại"));

        if (user.getLockedUntil() == null || !user.getLockedUntil().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tài khoản hiện không bị khóa đặt chỗ");
        }
        if (appealRepo.existsByUserIdAndStatus(user.getId(), AppealStatus.PENDING)) {
            throw new ApiException(HttpStatus.CONFLICT, "Bạn đã có đơn đang chờ duyệt");
        }

        StrikeAppeal appeal = new StrikeAppeal();
        appeal.setUser(user);
        appeal.setReason(req.reason().trim());
        appeal.setStatus(AppealStatus.PENDING);
        appealRepo.save(appeal);

        return ResponseEntity.status(HttpStatus.CREATED).body(AppealItem.from(appeal));
    }

    @GetMapping("/my")
    @Transactional(readOnly = true)
    public List<AppealItem> myAppeals(@AuthenticationPrincipal User user) {
        return appealRepo.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(AppealItem::from)
                .toList();
    }
}
