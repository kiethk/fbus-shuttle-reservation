package vn.edu.fpt.fbus.admin.service;

import vn.edu.fpt.fbus.admin.repository.SystemConfigRepository;

import org.springframework.stereotype.Service;

@Service
public class SystemConfigService {

    private final SystemConfigRepository repo;

    public SystemConfigService(SystemConfigRepository repo) {
        this.repo = repo;
    }

    public int getInt(String key, int defaultValue) {
        return repo.findById(key)
                .map(c -> Integer.parseInt(c.getValue().trim()))
                .orElse(defaultValue);
    }
}
