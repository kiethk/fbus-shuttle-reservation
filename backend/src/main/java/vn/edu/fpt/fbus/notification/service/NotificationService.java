package vn.edu.fpt.fbus.notification.service;

import vn.edu.fpt.fbus.notification.entity.Notification;
import vn.edu.fpt.fbus.notification.repository.NotificationRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.user.entity.User;

@Service
public class NotificationService {

    private final NotificationRepository repo;

    public NotificationService(NotificationRepository repo) {
        this.repo = repo;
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
}
