package com.pulsemessenger.chat.call.v2

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.pulsemessenger.chat.BuildConfig
import com.pulsemessenger.chat.R

object PulseAppUpdateNotifications {
    private const val CHANNEL_ID = "pulse_updates"
    private const val PLAY_STORE_PACKAGE = "com.android.vending"

    fun show(context: Context, push: PulseAppUpdatePush) {
        if (BuildConfig.VERSION_CODE >= push.latestVersionCode) return
        ensureChannel(context)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) return

        val pendingIntent = PendingIntent.getActivity(
            context,
            notificationId(),
            Intent(
                Intent.ACTION_VIEW,
                Uri.parse("market://details?id=${context.packageName}"),
            ).apply {
                setPackage(PLAY_STORE_PACKAGE)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val body = context.getString(R.string.pulse_update_notification_body, push.versionName)
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_pulse_notification)
            .setColor(context.getColor(R.color.pulse_notification_color))
            .setContentTitle(context.getString(R.string.pulse_update_notification_title))
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .build()
        try {
            NotificationManagerCompat.from(context).notify(notificationId(), notification)
        } catch (_: SecurityException) {
            return
        }
    }

    private fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.pulse_update_channel_name),
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply {
                description = context.getString(R.string.pulse_update_channel_description)
            },
        )
    }

    private fun notificationId(): Int = "pulse_app_update".hashCode() and Int.MAX_VALUE
}
