package com.pulsemessenger.chat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;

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
        boolean enabled = call.getBoolean("enabled", false);
        getActivity().runOnUiThread(() -> {
            interceptBackButton = enabled;
            if (getActivity() instanceof MainActivity) {
                ((MainActivity) getActivity()).setPulseBackNavigationEnabled(enabled);
            }
            JSObject result = new JSObject();
            result.put("enabled", enabled);
            call.resolve(result);
        });
    }

    public static boolean dispatchBackButton() {
        PulseNavigationPlugin plugin = instance;
        if (plugin == null || !plugin.interceptBackButton) return false;
        plugin.notifyListeners("backButton", new JSObject());
        return true;
    }

    @PluginMethod
    public void getSystemBarOverlap(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            View webView = getBridge().getWebView();
            View decor = getActivity().getWindow().getDecorView();
            WindowInsets insets = decor.getRootWindowInsets();
            if (webView == null || insets == null || decor.getHeight() == 0 || decor.getWidth() == 0) {
                call.reject("System bar insets are not available yet");
                return;
            }
            Insets status = insets.getInsets(WindowInsets.Type.statusBars() | WindowInsets.Type.displayCutout());
            Insets navigation = insets.getInsets(WindowInsets.Type.navigationBars());
            int[] location = new int[2];
            webView.getLocationInWindow(location);
            float density = getActivity().getResources().getDisplayMetrics().density;
            JSObject result = new JSObject();
            result.put("top", Math.max(0, status.top - location[1]) / density);
            result.put("bottom", Math.max(0, location[1] + webView.getHeight() - (decor.getHeight() - navigation.bottom)) / density);
            result.put("right", Math.max(0, location[0] + webView.getWidth() - (decor.getWidth() - navigation.right)) / density);
            call.resolve(result);
        });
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
