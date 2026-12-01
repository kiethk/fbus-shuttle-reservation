package vn.edu.fpt.fbus.auth.service;

import vn.edu.fpt.fbus.auth.dto.*;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;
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

        sendOtpEmail(email, fullName, studentId, otp);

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

    private void sendOtpEmail(String to, String fullName, String studentId, String otp) {
        String subject = "[F-BUS] Mã OTP xác thực đăng ký: " + otp;
        String plainBody = "Xin chào " + fullName + ",\n\n"
                + "Mã OTP hoàn tất đăng ký F-BUS (MSSV " + studentId + ") của bạn là: " + otp + "\n"
                + "Mã có hiệu lực trong 5 phút (tối đa 5 lần nhập).\n\n"
                + "Trân trọng,\nF-BUS Shuttle · FPT University HCMC";
        String htmlBody = buildOtpEmailHtml(fullName, studentId, to, otp);

        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            try {
                var payload = java.util.Map.of(
                        "sender", java.util.Map.of("name", "F-BUS Shuttle", "email", senderEmail),
                        "to", java.util.List.of(java.util.Map.of("email", to, "name", fullName)),
                        "subject", subject,
                        "htmlContent", htmlBody,
                        "textContent", plainBody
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
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, true, StandardCharsets.UTF_8.name());
            helper.setFrom(mailUsername, "F-BUS Shuttle");
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(plainBody, htmlBody);
            mailSender.send(mime);
            log.info("Đã gửi OTP đăng ký qua SMTP tới {}", to);
        } catch (Exception ex) {
            log.error("Gửi SMTP thất bại tới {}: {}", to, ex.getMessage());
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể gửi email OTP (SMTP timeout/blocked), vui lòng thử lại");
        }
    }

    static String buildOtpEmailHtml(String fullName, String studentId, String email, String otp) {
        String safeName = HtmlUtils.htmlEscape(fullName);
        String safeStudentId = HtmlUtils.htmlEscape(studentId);
        String safeEmail = HtmlUtils.htmlEscape(email);
        String safeOtp = HtmlUtils.htmlEscape(otp);

        return """
                <!DOCTYPE html>
                <html lang="vi">
                <head>
                  <meta charset="UTF-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                  <title>Xác thực tài khoản F-BUS</title>
                </head>
                <body style="margin:0;padding:0;background-color:#F4F6FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
                  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
                    Mã OTP F-BUS của bạn là %s (hiệu lực trong 5 phút).
                  </div>
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F4F6FA;padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 12px 30px rgba(15,23,42,0.06);">
                          <tr>
                            <td style="background-color:#F37021;background-image:linear-gradient(135deg,#F37021 0%%,#EA580C 100%%);padding:28px 32px;text-align:left;">
                              <div style="display:inline-block;background-color:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.35);border-radius:999px;padding:4px 12px;font-size:11px;font-weight:700;letter-spacing:1.2px;color:#FFFFFF;text-transform:uppercase;">
                                F-BUS &middot; FPTU CAMPUS TRANSIT
                              </div>
                              <h1 style="margin:14px 0 6px 0;font-size:22px;line-height:1.3;font-weight:800;color:#FFFFFF;">
                                Xác thực đăng ký tài khoản
                              </h1>
                              <p style="margin:0;font-size:13px;line-height:1.5;color:#FFEDD5;">
                                Hệ thống đặt chỗ xe buýt nội khu FPT University HCMC
                              </p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:32px;">
                              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.6;color:#1E293B;">
                                Xin chào <strong>%s</strong>,
                              </p>
                              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#475569;">
                                Bạn vừa yêu cầu đăng ký tài khoản sinh viên trên cổng thông tin <strong>F-BUS</strong>. Vui lòng nhập mã OTP 6 chữ số bên dưới để hoàn tất xác thực:
                              </p>
                              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;">
                                <tr>
                                  <td align="center" style="background-color:#FFF7ED;border:1.5px dashed #FB923C;border-radius:16px;padding:24px 16px;">
                                    <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#C2410C;margin-bottom:10px;">
                                      MÃ XÁC THỰC OTP
                                    </div>
                                    <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:36px;line-height:1.1;font-weight:800;letter-spacing:10px;color:#0F172A;padding-left:10px;">
                                      %s
                                    </div>
                                    <div style="margin-top:12px;font-size:12px;font-weight:600;color:#9A3412;">
                                      Có hiệu lực trong 5 phút &middot; Tối đa 5 lần nhập
                                    </div>
                                  </td>
                                </tr>
                              </table>
                              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;margin:0 0 22px 0;">
                                <tr>
                                  <td style="padding:14px 18px;border-bottom:1px solid #E2E8F0;">
                                    <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0">
                                      <tr>
                                        <td style="font-size:12px;color:#64748B;">Mã số sinh viên</td>
                                        <td align="right" style="font-size:13px;font-weight:700;color:#0F172A;font-family:'SFMono-Regular',Consolas,monospace;">%s</td>
                                      </tr>
                                    </table>
                                  </td>
                                </tr>
                                <tr>
                                  <td style="padding:14px 18px;">
                                    <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0">
                                      <tr>
                                        <td style="font-size:12px;color:#64748B;">Email đăng ký</td>
                                        <td align="right" style="font-size:13px;font-weight:600;color:#0F172A;">%s</td>
                                      </tr>
                                    </table>
                                  </td>
                                </tr>
                              </table>
                              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FEF2F2;border-left:4px solid #EF4444;border-radius:8px;">
                                <tr>
                                  <td style="padding:12px 14px;font-size:12px;line-height:1.5;color:#7F1D1D;">
                                    <strong>Lưu ý bảo mật:</strong> Tuyệt đối không chia sẻ mã OTP này cho bất kỳ ai. Nếu bạn không thực hiện yêu cầu đăng ký, hãy bỏ qua email này.
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                          <tr>
                            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:18px 32px;text-align:center;">
                              <p style="margin:0 0 4px 0;font-size:12px;font-weight:700;color:#334155;">
                                &copy; 2026 F-BUS Shuttle &middot; FPT University HCMC
                              </p>
                              <p style="margin:0;font-size:11px;color:#64748B;">
                                Khu Công nghệ cao, TP. Thủ Đức, TP. Hồ Chí Minh &middot; Múi giờ UTC+7
                              </p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(safeOtp, safeName, safeOtp, safeStudentId, safeEmail);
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
