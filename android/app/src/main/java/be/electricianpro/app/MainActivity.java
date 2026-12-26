package be.electricianpro.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ItemsWidgetPlugin.class);
        keepShared(getIntent());
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        keepShared(intent);
        super.onNewIntent(intent);
    }

    /** "Share" from Google Maps: keep the text until the web app asks for it. */
    private void keepShared(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (text == null) return;
        getSharedPreferences("ep_share", MODE_PRIVATE).edit().putString("text", text).commit();
        intent.removeExtra(Intent.EXTRA_TEXT);
    }
}
