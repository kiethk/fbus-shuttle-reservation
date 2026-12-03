package vn.edu.fpt.fbus.reservation.entity;

import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.enums.EntryType;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reservations")
public class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "guest_student_id", length = 20)
    private String guestStudentId;

    @Column(name = "ticket_code", nullable = false, unique = true, length = 20)
    private String ticketCode;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "reservation_status")
    private ReservationStatus status;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "entry_type", nullable = false, columnDefinition = "entry_type")
    private EntryType entryType = EntryType.BOOKED;

    @Column(name = "waitlist_seq")
    private Integer waitlistSeq;

    @Column(name = "booking_type", nullable = false, length = 20)
    private String bookingType = "PASS";

    @Column(name = "paid_amount", nullable = false)
    private int paidAmount = 0;

    @Column(name = "payment_expires_at")
    private Instant paymentExpiresAt;

    @Column(name = "boarded_at")
    private Instant boardedAt;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "no_show_at")
    private Instant noShowAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "boarding_location_id")
    private Location boardingLocation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "alighting_location_id")
    private Location alightingLocation;

    @Column(name = "boarding_stop_order", nullable = false)
    private int boardingStopOrder = 1;

    @Column(name = "alighting_stop_order", nullable = false)
    private int alightingStopOrder = 2;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public Trip getTrip() { return trip; }
    public void setTrip(Trip trip) { this.trip = trip; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getGuestStudentId() { return guestStudentId; }
    public void setGuestStudentId(String guestStudentId) { this.guestStudentId = guestStudentId; }
    public String getTicketCode() { return ticketCode; }
    public void setTicketCode(String ticketCode) { this.ticketCode = ticketCode; }
    public ReservationStatus getStatus() { return status; }
    public void setStatus(ReservationStatus status) { this.status = status; }
    public EntryType getEntryType() { return entryType; }
    public void setEntryType(EntryType entryType) { this.entryType = entryType; }
    public Integer getWaitlistSeq() { return waitlistSeq; }
    public void setWaitlistSeq(Integer waitlistSeq) { this.waitlistSeq = waitlistSeq; }
    public String getBookingType() { return bookingType; }
    public void setBookingType(String bookingType) { this.bookingType = bookingType; }
    public int getPaidAmount() { return paidAmount; }
    public void setPaidAmount(int paidAmount) { this.paidAmount = paidAmount; }
    public Instant getPaymentExpiresAt() { return paymentExpiresAt; }
    public void setPaymentExpiresAt(Instant paymentExpiresAt) { this.paymentExpiresAt = paymentExpiresAt; }
    public Instant getBoardedAt() { return boardedAt; }
    public void setBoardedAt(Instant boardedAt) { this.boardedAt = boardedAt; }
    public Instant getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(Instant cancelledAt) { this.cancelledAt = cancelledAt; }
    public Instant getNoShowAt() { return noShowAt; }
    public void setNoShowAt(Instant noShowAt) { this.noShowAt = noShowAt; }
    public Location getBoardingLocation() { return boardingLocation; }
    public void setBoardingLocation(Location boardingLocation) { this.boardingLocation = boardingLocation; }
    public Location getAlightingLocation() { return alightingLocation; }
    public void setAlightingLocation(Location alightingLocation) { this.alightingLocation = alightingLocation; }
    public int getBoardingStopOrder() { return boardingStopOrder; }
    public void setBoardingStopOrder(int boardingStopOrder) { this.boardingStopOrder = boardingStopOrder; }
    public int getAlightingStopOrder() { return alightingStopOrder; }
    public void setAlightingStopOrder(int alightingStopOrder) { this.alightingStopOrder = alightingStopOrder; }
    public Instant getCreatedAt() { return createdAt; }
}
