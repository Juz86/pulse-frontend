package com.pulsemessenger.chat.call.v2

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.pulsemessenger.chat.MainActivity
import com.pulsemessenger.chat.R

object PulseAnnouncementNotifications {
    private const val CHANNEL_ID = "pulse_announcements"

    fun show(context: Context, push: PulseAnnouncementPush) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return
        ensureChannel(context)
        val intent = Intent(context, MainActivity::class.java).apply {
            action = "FCM_PLUGIN_ACTIVITY"
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("google.message_id", push.announcementId)
            putExtra("type", "pulse_announcement")
            putExtra("open", "pulse_system_chat")
            putExtra("announcementId", push.announcementId)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            push.announcementId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_pulse_notification)
            .setColor(context.getColor(R.color.pulse_notification_color))
            .setContentTitle(context.getString(R.string.app_name))
            .setContentText(push.title)
            .setStyle(NotificationCompat.BigTextStyle().bigText(push.body))
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .build()
        runCatching {
            NotificationManagerCompat.from(context).notify(push.announcementId.hashCode() and Int.MAX_VALUE, notification)
        }
    }

    private fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "Pulse-aankondigingen", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Officiële tips, veiligheidsberichten en Pulse-updates"
                lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
            },
        )
    }
}
