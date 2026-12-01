package vn.edu.fpt.fbus.notification.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import vn.edu.fpt.fbus.notification.entity.Notification;
import vn.edu.fpt.fbus.notification.repository.NotificationRepository;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationControllerTest {

    @Mock private NotificationRepository notificationRepository;

    @Test
    void listUsesOneBasedPagingAndOnlyTheAuthenticatedUsersNotifications() {
        UUID userId = UUID.randomUUID();
        User user = org.mockito.Mockito.mock(User.class);
        when(user.getId()).thenReturn(userId);

        Notification notification = new Notification();
        notification.setUser(user);
        notification.setType("PROMOTED");
        notification.setTitle("Đã được đôn chỗ");
        notification.setMessage("Bạn đã được đôn lên Có chỗ.");
        var page = new PageImpl<>(List.of(notification), PageRequest.of(0, 10), 1);
        when(notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 10)))
                .thenReturn(page);

        var result = new NotificationController(notificationRepository).list(user, 1, 10);

        assertEquals(1, result.page());
        assertEquals(10, result.limit());
        assertEquals(1, result.total());
        assertEquals("PROMOTED", result.items().getFirst().type());
        verify(notificationRepository).findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 10));
    }
}
