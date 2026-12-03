package vn.edu.fpt.fbus.reservation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record WalkInRequest(
        @NotBlank(message = "Vui lòng nhập MSSV")
        @Pattern(regexp = "^[A-Za-z]{2}\\d{6}$", message = "MSSV phải gồm 2 chữ + 6 số (vd: CE180001)")
        String studentId,
        Integer boardingStopOrder,
        Integer alightingStopOrder,
        Boolean confirmCashPaid
) {
    public WalkInRequest(String studentId, Integer boardingStopOrder, Integer alightingStopOrder) {
        this(studentId, boardingStopOrder, alightingStopOrder, false);
    }
}
