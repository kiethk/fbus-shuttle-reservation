package vn.edu.fpt.fbus.auth.service;

import vn.edu.fpt.fbus.auth.dto.*;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.security.JwtService;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;
import vn.edu.fpt.fbus.user.enums.UserRole;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HexFormat;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final long OTP_TTL_SECONDS = 300;
    private static final long OTP_COOLDOWN_SECONDS = 60;
    private static final int MAX_ATTEMPTS = 5;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JavaMailSender mailSender;
    private final String mailUsername;
    private final String brevoApiKey;
    private final String senderEmail;
    private final RestClient restClient = RestClient.builder().build();

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            JavaMailSender mailSender,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${app.otp.brevo-api-key:}") String brevoApiKey,
            @Value("${app.otp.sender-email:noreply@fbus.edu.vn}") String senderEmail) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.mailSender = mailSender;
        this.mailUsername = mailUsername;
        this.brevoApiKey = brevoApiKey;
        this.senderEmail = senderEmail;
    }

    @Transactional
    public RequestOtpResponse registerRequestOtp(RegisterRequestOtp req) {
        String studentId = req.studentId().trim().toUpperCase();
        String email = req.email().trim().toLowerCase();
        String fullName = req.fullName().trim();

        var existingByStudent = userRepository.findByStudentIdIgnoreCase(studentId);
        if (existingByStudent.isPresent() && existingByStudent.get().isEmailVerified()) {
            throw new ApiException(HttpStatus.CONFLICT, "MSSV đã được đăng ký, vui lòng đăng nhập");
        }

        var existingByEmail = userRepository.findByEmailIgnoreCase(email);
        if (existingByEmail.isPresent()) {
            User emailOwner = existingByEmail.get();
            boolean samePendingStudent = !emailOwner.isEmailVerified()
                    && studentId.equalsIgnoreCase(emailOwner.getStudentId());
            if (!samePendingStudent) {
                throw new ApiException(HttpStatus.CONFLICT, "Email này đã được gắn với tài khoản khác");
            }
        }

        User user = existingByStudent.orElseGet(User::new);
        Instant now = Instant.now();
        if (user.getOtpSentAt() != null && user.getOtpSentAt().plusSeconds(OTP_COOLDOWN_SECONDS).isAfter(now)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Vui lòng chờ 60 giây trước khi gửi lại");
        }

        String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
        user.setStudentId(studentId);
        user.setEmail(email);
        user.setFullName(fullName);
        user.setRole(UserRole.STUDENT);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setEmailVerified(false);
        user.setActive(true);
        user.setOtpHash(sha256(otp));
        user.setOtpExpiresAt(now.plusSeconds(OTP_TTL_SECONDS));
        user.setOtpAttempts(0);
        user.setOtpSentAt(now);
        userRepository.save(user);

        sendOtpEmail(email, fullName, otp);

        return new RequestOtpResponse(
                "Đã gửi mã OTP 6 số tới email để hoàn tất đăng ký",
                maskEmail(email)
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse registerVerifyOtp(RegisterVerifyOtp req) {
        String studentId = req.studentId().trim().toUpperCase();
        User user = userRepository.findByStudentIdIgnoreCase(studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Chưa có yêu cầu đăng ký cho MSSV này"));

        if (user.isEmailVerified()) {
            throw new ApiException(HttpStatus.CONFLICT, "Tài khoản đã xác thực, vui lòng đăng nhập");
        }
        if (user.getOtpHash() == null || user.getOtpExpiresAt() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng yêu cầu mã OTP trước");
        }
        if (user.getOtpExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mã OTP đã hết hạn, vui lòng gửi lại");
        }
        if (user.getOtpAttempts() >= MAX_ATTEMPTS) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Vượt quá số lần thử, vui lòng yêu cầu OTP mới");
        }

        if (!sha256(req.otp()).equals(user.getOtpHash())) {
            int nextAttempts = user.getOtpAttempts() + 1;
            user.setOtpAttempts(nextAttempts);
            userRepository.save(user);
            if (nextAttempts >= MAX_ATTEMPTS) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Vượt quá số lần thử, vui lòng yêu cầu OTP mới");
            }
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mã OTP không đúng (" + nextAttempts + "/5)");
        }

        user.setEmailVerified(true);
        user.setOtpHash(null);
        user.setOtpExpiresAt(null);
        user.setOtpAttempts(0);
        userRepository.save(user);

        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        String identifier = req.identifier().trim();
        User user = userRepository.findByStudentIdIgnoreCaseOrEmailIgnoreCase(identifier, identifier)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sai tài khoản hoặc mật khẩu"));

        if (!user.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản chưa xác thực OTP khi đăng ký");
        }
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đã bị vô hiệu hóa");
        }
        if (user.getPasswordHash() == null || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Sai tài khoản hoặc mật khẩu");
        }

        return buildAuthResponse(user);
    }

    private AuthResponse buildAuthResponse(User user) {
        String token = jwtService.generateToken(user);
        String redirectUrl = switch (user.getRole()) {
            case ADMIN -> "/admin";
            case COORDINATOR -> "/coordinator";
            case STUDENT -> "/trips";
        };
        return new AuthResponse(token, UserSummary.from(user), redirectUrl);
    }

    private void sendOtpEmail(String to, String fullName, String otp) {
        String subject = "[F-BUS] Mã OTP xác thực đăng ký tài khoản";
        String body = "Xin chào " + fullName + ",\n\nMã OTP hoàn tất đăng ký F-BUS của bạn là: " + otp
                + "\nMã có hiệu lực trong 5 phút.\n\nTrân trọng,\nF-BUS Team";

        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            try {
                var payload = java.util.Map.of(
                        "sender", java.util.Map.of("name", "F-BUS Shuttle", "email", senderEmail),
                        "to", java.util.List.of(java.util.Map.of("email", to, "name", fullName)),
                        "subject", subject,
                        "textContent", body
                );
                restClient.post()
                        .uri("https://api.brevo.com/v3/smtp/email")
                        .header("api-key", brevoApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(payload)
                        .retrieve()
                        .toBodilessEntity();
                log.info("Đã gửi OTP qua Brevo HTTPS tới {}", to);
                return;
            } catch (Exception ex) {
                log.error("Gửi Brevo thất bại tới {}: {}", to, ex.getMessage());
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể gửi email OTP, vui lòng thử lại");
            }
        }

        if (mailUsername == null || mailUsername.isBlank()) {
            log.warn("[DEV_OTP] SMTP chưa cấu hình. OTP cho {} = {}", to, otp);
            return;
        }
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(mailUsername);
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
            log.info("Đã gửi OTP đăng ký qua SMTP tới {}", to);
        } catch (Exception ex) {
            log.error("Gửi SMTP thất bại tới {}: {}", to, ex.getMessage());
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể gửi email OTP (SMTP timeout/blocked), vui lòng thử lại");
        }
    }

    private static String maskEmail(String email) {
        int at = email.indexOf('@');
        if (at <= 1) return "***" + email.substring(Math.max(0, at));
        return email.charAt(0) + "***" + email.substring(at);
    }

    private static String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
