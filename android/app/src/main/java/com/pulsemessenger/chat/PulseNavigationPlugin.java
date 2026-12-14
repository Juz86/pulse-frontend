package com.pulsemessenger.chat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;

@CapacitorPlugin(name = "PulseNavigation")
public class PulseNavigationPlugin extends Plugin {
    private static volatile PulseNavigationPlugin instance;
    private volatile boolean interceptBackButton;
    private Integer originalStatusBarColor;
    private Integer originalNavigationBarColor;
    private Integer originalNavigationBarDividerColor;
    private Integer originalSystemUiVisibility;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
        super.handleOnDestroy();
    }

    @PluginMethod
    public void setBackNavigationEnabled(PluginCall call) {
        interceptBackButton = call.getBoolean("enabled", false);
        JSObject result = new JSObject();
        result.put("enabled", interceptBackButton);
        call.resolve(result);
    }

    public static boolean dispatchBackButton() {
        PulseNavigationPlugin plugin = instance;
        if (plugin == null || !plugin.interceptBackButton) return false;
        plugin.notifyListeners("backButton", new JSObject());
        return true;
    }

    @PluginMethod
    public void setSystemBars(PluginCall call) {
        String statusBarColor = call.getString("statusBarColor");
        String navigationBarColor = call.getString("navigationBarColor");
        Boolean lightStatusIcons = call.getBoolean("lightStatusIcons", false);
        Boolean lightNavigationIcons = call.getBoolean("lightNavigationIcons", false);

        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            if (originalStatusBarColor == null) {
                originalStatusBarColor = window.getStatusBarColor();
                originalNavigationBarColor = window.getNavigationBarColor();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    originalNavigationBarDividerColor = window.getNavigationBarDividerColor();
                }
                originalSystemUiVisibility = window.getDecorView().getSystemUiVisibility();
            }
            if (statusBarColor != null) window.setStatusBarColor(parseColor(statusBarColor, window.getStatusBarColor()));
            if (navigationBarColor != null) {
                window.setNavigationBarColor(parseColor(navigationBarColor, window.getNavigationBarColor()));
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) window.setNavigationBarDividerColor(Color.TRANSPARENT);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) window.setNavigationBarContrastEnforced(false);
            }

            int visibility = window.getDecorView().getSystemUiVisibility();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                visibility = lightStatusIcons
                    ? visibility | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                    : visibility & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                visibility = lightNavigationIcons
                    ? visibility | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                    : visibility & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            window.getDecorView().setSystemUiVisibility(visibility);
            call.resolve();
        });
    }

    @PluginMethod
    public void resetSystemBars(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            if (originalStatusBarColor != null) window.setStatusBarColor(originalStatusBarColor);
            if (originalNavigationBarColor != null) window.setNavigationBarColor(originalNavigationBarColor);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && originalNavigationBarDividerColor != null) {
                window.setNavigationBarDividerColor(originalNavigationBarDividerColor);
            }
            if (originalSystemUiVisibility != null) window.getDecorView().setSystemUiVisibility(originalSystemUiVisibility);
            originalStatusBarColor = null;
            originalNavigationBarColor = null;
            originalNavigationBarDividerColor = null;
            originalSystemUiVisibility = null;
            call.resolve();
        });
    }

    private int parseColor(String color, int fallback) {
        try {
            return Color.parseColor(color);
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }
}
