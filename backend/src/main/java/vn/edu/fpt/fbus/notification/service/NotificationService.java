package vn.edu.fpt.fbus.notification.service;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;
import vn.edu.fpt.fbus.notification.entity.Notification;
import vn.edu.fpt.fbus.notification.repository.NotificationRepository;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.user.entity.User;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository repo;
    private final JavaMailSender mailSender;
    private final RestClient restClient;
    private final String mailUsername;
    private final String brevoApiKey;
    private final String senderEmail;

    public NotificationService(
            NotificationRepository repo,
            JavaMailSender mailSender,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${app.otp.brevo-api-key:}") String brevoApiKey,
            @Value("${app.otp.sender-email:noreply@fbus.edu.vn}") String senderEmail) {
        this.repo = repo;
        this.mailSender = mailSender;
        this.mailUsername = mailUsername;
        this.brevoApiKey = brevoApiKey;
        this.senderEmail = senderEmail;

        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(5000);
        rf.setReadTimeout(5000);
        this.restClient = RestClient.builder().requestFactory(rf).build();
    }

    @Transactional
    public Notification createInApp(User user, Trip trip, String type, String title, String message) {
        Notification n = new Notification();
        n.setUser(user);
        n.setTrip(trip);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        n.setRead(false);
        n.setEmailSent(false);
        return repo.save(n);
    }

    /**
     * Saves in-app notification and attempts email delivery (SMTP / Brevo).
     * Never throws on mail failure: leaves emailSent=false if delivery fails.
     */
    @Transactional
    public Notification createAndSendEmail(User user, Trip trip, String type, String title, String message) {
        Notification n = createInApp(user, trip, type, title, message);
        boolean sent = trySendEmail(user.getEmail(), user.getFullName(), title, message);
        if (sent) {
            n.setEmailSent(true);
            n = repo.save(n);
        }
        return n;
    }

    private boolean trySendEmail(String to, String fullName, String subject, String body) {
        if (to == null || to.isBlank()) {
            return false;
        }
        String fullSubject = "[F-BUS] " + subject;
        String htmlBody = "<div style=\"font-family:sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px\">"
                + "<h2 style=\"color:#F37021;margin-top:0\">" + HtmlUtils.htmlEscape(subject) + "</h2>"
                + "<p>Xin chào <strong>" + HtmlUtils.htmlEscape(fullName != null ? fullName : "Sinh viên") + "</strong>,</p>"
                + "<p style=\"line-height:1.6;color:#1e293b\">" + HtmlUtils.htmlEscape(body) + "</p>"
                + "<hr style=\"border:none;border-top:1px solid #e2e8f0;margin:16px 0\"/>"
                + "<p style=\"font-size:12px;color:#64748b\">F-BUS Shuttle · FPT University HCMC</p>"
                + "</div>";

        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            try {
                Map<String, Object> payload = Map.of(
                        "sender", Map.of("name", "F-BUS Shuttle", "email", senderEmail),
                        "to", List.of(Map.of("email", to, "name", fullName != null ? fullName : to)),
                        "subject", fullSubject,
                        "htmlContent", htmlBody,
                        "textContent", body
                );
                restClient.post()
                        .uri("https://api.brevo.com/v3/smtp/email")
                        .header("api-key", brevoApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(payload)
                        .retrieve()
                        .toBodilessEntity();
                return true;
            } catch (Exception ex) {
                log.warn("Gửi email thông báo qua Brevo thất bại tới {}: {}", to, ex.getMessage());
                return false;
            }
        }

        if (mailUsername == null || mailUsername.isBlank()) {
            log.debug("[DEV_MAIL] SMTP chưa cấu hình. Bỏ qua gửi mail tới {}: {}", to, fullSubject);
            return false;
        }

        try {
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, true, StandardCharsets.UTF_8.name());
            helper.setFrom(mailUsername, "F-BUS Shuttle");
            helper.setTo(to);
            helper.setSubject(fullSubject);
            helper.setText(body, htmlBody);
            mailSender.send(mime);
            return true;
        } catch (Exception ex) {
            log.warn("Gửi email thông báo qua SMTP thất bại tới {}: {}", to, ex.getMessage());
            return false;
        }
    }
}
