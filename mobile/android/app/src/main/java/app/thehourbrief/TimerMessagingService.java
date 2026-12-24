package app.thehourbrief;

import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * Capacitor's push service, plus one thing: the 9 AM sprint push arrives as a data-only message (kind "timer", api/_push.js
 * sendSprint) and is drawn here as a notification whose clock counts down (SprintNotify.showPush). Every other push goes
 * exactly where it went before. Replaces the plugin's own service in AndroidManifest.xml.
 */
public class TimerMessagingService extends MessagingService {
    @Override
    public void onMessageReceived(@NonNull RemoteMessage msg) {
        Map<String, String> d = msg.getData();
        if (msg.getNotification() == null && d != null && "timer".equals(d.get("kind")) && d.get("end") != null) {
            SprintNotify.showPush(getApplicationContext(), d);
        }
        super.onMessageReceived(msg);
    }
}
