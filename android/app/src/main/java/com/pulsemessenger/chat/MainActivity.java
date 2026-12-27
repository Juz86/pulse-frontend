package com.pulsemessenger.chat;

import com.getcapacitor.BridgeActivity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Build;
import android.view.Window;
import androidx.activity.OnBackPressedCallback;

import com.pulsemessenger.chat.call.v2.PulseCallFollowUpStore;
import com.pulsemessenger.chat.call.v2.PulseCallUiResumeRouter;
import com.pulsemessenger.chat.call.v2.PulseTabletCallPanelHost;
import com.pulsemessenger.chat.e2ee.v2.PulseE2eeV2Plugin;

public class MainActivity extends BridgeActivity {
    public static final String ACTION_OPEN_CALL_CONTACT =
        "com.pulsemessenger.chat.OPEN_CALL_CONTACT";
    public static final String EXTRA_CALL_CONTACT_UID = "call_contact_uid";
    public static final String EXTRA_CALL_CONTACT_NAME = "call_contact_name";

    private PulseTabletCallPanelHost tabletCallPanelHost;
    private OnBackPressedCallback pulseBackCallback;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        captureCallContactAction(getIntent());
        PulseWebUpdateManager.prepareForAppStart(this);
        registerPlugin(PulseAppUpdatePlugin.class);
        registerPlugin(PulseCallPlugin.class);
        registerPlugin(PulseE2eeV2Plugin.class);
        registerPlugin(PulseWebUpdatePlugin.class);
        registerPlugin(PulseNavigationPlugin.class);
        super.onCreate(savedInstanceState);
        pulseBackCallback = new OnBackPressedCallback(false) {
            @Override
            public void handleOnBackPressed() {
                if (PulseNavigationPlugin.dispatchBackButton()) return;
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
            }
        };
        getOnBackPressedDispatcher().addCallback(this, pulseBackCallback);
        removeAndroidNavigationDivider();
        tabletCallPanelHost = new PulseTabletCallPanelHost(this);
        tabletCallPanelHost.attach();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        captureCallContactAction(intent);
        super.onNewIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        PulseCallUiResumeRouter.restoreActiveCall(this);
    }

    public void setPulseBackNavigationEnabled(boolean enabled) {
        if (pulseBackCallback != null) pulseBackCallback.setEnabled(enabled);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        removeAndroidNavigationDivider();
        if (tabletCallPanelHost != null) {
            tabletCallPanelHost.onConfigurationChanged();
        }
    }

    @Override
    public void onDestroy() {
        if (tabletCallPanelHost != null) {
            tabletCallPanelHost.dispose();
            tabletCallPanelHost = null;
        }
        super.onDestroy();
    }

    private void captureCallContactAction(Intent intent) {
        if (intent == null || !ACTION_OPEN_CALL_CONTACT.equals(intent.getAction())) return;
        String peerUid = intent.getStringExtra(EXTRA_CALL_CONTACT_UID);
        String displayName = intent.getStringExtra(EXTRA_CALL_CONTACT_NAME);
        if (peerUid == null || displayName == null) return;
        PulseCallFollowUpStore.INSTANCE.saveMessage(this, peerUid, displayName);
    }

    private void removeAndroidNavigationDivider() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.setNavigationBarDividerColor(Color.TRANSPARENT);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setNavigationBarContrastEnforced(false);
        }
    }
}
