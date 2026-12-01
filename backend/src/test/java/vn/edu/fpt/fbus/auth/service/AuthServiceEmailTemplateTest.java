package vn.edu.fpt.fbus.auth.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuthServiceEmailTemplateTest {

    @Test
    void buildOtpEmailHtml_rendersBrandOtpAndEscapesHtml() {
        String html = AuthService.buildOtpEmailHtml(
                "Nguyễn <script>alert(1)</script> Thành",
                "SE204238",
                "thanh@fpt.edu.vn",
                "482910"
        );

        assertTrue(html.contains("F-BUS"), "Expected F-BUS branding");
        assertTrue(html.contains("#F37021"), "Expected FPT orange theme color");
        assertTrue(html.contains("482910"), "Expected 6-digit OTP");
        assertTrue(html.contains("SE204238"), "Expected student ID");
        assertTrue(html.contains("5 phút"), "Expected 5-minute expiry notice");
        assertFalse(html.contains("<script>alert(1)</script>"), "Raw HTML tags must be escaped");
        assertTrue(html.contains("&lt;script&gt;"), "Escaped tag expected");
    }
}
