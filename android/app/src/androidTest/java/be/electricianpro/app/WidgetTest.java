package be.electricianpro.app;

import static org.junit.Assert.*;

import android.app.UiAutomation;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.Bitmap;
import android.os.ParcelFileDescriptor;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ListView;
import android.widget.TextView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Places the real home-screen widget in a widget host, the same way a launcher does, and checks the rows appear. */
@RunWith(AndroidJUnit4.class)
public class WidgetTest {
    private static String dump(View v, int depth) {
        String s = "\n" + new String(new char[depth]).replace('\0', ' ') + v.getClass().getSimpleName()
                + (v instanceof TextView ? " '" + ((TextView) v).getText() + "'" : "") + " " + v.getWidth() + "x" + v.getHeight();
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) s += dump(((ViewGroup) v).getChildAt(i), depth + 1);
        return s;
    }

    @Test
    public void widgetShowsRows() throws Exception {
        Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();
        UiAutomation ui = InstrumentationRegistry.getInstrumentation().getUiAutomation();
        try (ParcelFileDescriptor p = ui.executeShellCommand("appwidget grantbind --package " + ctx.getPackageName() + " --user 0");
             FileInputStream in = new FileInputStream(p.getFileDescriptor())) { while (in.read() != -1) { } }

        try (ActivityScenario<MainActivity> sc = ActivityScenario.launch(MainActivity.class)) {
            Thread.sleep(10000); // let the web app finish its own first widget push
            AppWidgetHost host = new AppWidgetHost(ctx, 77);
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int id = host.allocateAppWidgetId();
            assertTrue("bind", mgr.bindAppWidgetIdIfAllowed(id, new ComponentName(ctx, ItemsWidgetProvider.class)));
            ctx.getSharedPreferences(ItemsWidgetProvider.PREFS, Context.MODE_PRIVATE).edit().putString("data",
                    "{\"title\":\"Materiale\",\"count\":2,\"size\":\"M\",\"light\":false,\"empty\":\"Nimic\",\"items\":[{\"id\":\"a\",\"n\":\"Invertor Huawei\",\"s\":\"x1\"},{\"id\":\"b\",\"n\":\"Cablu solar 6mm\",\"s\":\"\"}]}").commit();
            final AppWidgetHostView[] view = new AppWidgetHostView[1];
            sc.onActivity(a -> {
                host.startListening();
                AppWidgetProviderInfo info = mgr.getAppWidgetInfo(id);
                view[0] = host.createView(a, id, info);
                a.setContentView(view[0], new ViewGroup.LayoutParams(a.getResources().getDisplayMetrics().widthPixels, 700));
            });
            ItemsWidgetProvider.refresh(ctx);
            Thread.sleep(8000);
            final String[] tree = new String[1];
            final int[] rows = new int[1];
            sc.onActivity(a -> {
                tree[0] = dump(view[0], 0);
                View list = view[0].findViewById(R.id.widget_list);
                rows[0] = list instanceof ListView ? ((ListView) list).getChildCount() : -1;
            });
            Log.i("WidgetTest", "TREE " + tree[0]);
            Bitmap shot = ui.takeScreenshot();
            try (FileOutputStream out = new FileOutputStream(new File(ctx.getExternalFilesDir(null), "widget.png"))) { shot.compress(Bitmap.CompressFormat.PNG, 90, out); }
            Thread.sleep(500);
            Bitmap before = ui.takeScreenshot();
            try (FileOutputStream out = new FileOutputStream(new File(ctx.getExternalFilesDir(null), "before.png"))) { before.compress(Bitmap.CompressFormat.PNG, 90, out); }
            assertEquals("rows in widget, tree:" + tree[0], 2, rows[0]);
            assertTrue("item text, tree:" + tree[0], tree[0].contains("Invertor Huawei"));

            // tick the first row off, exactly like a finger tap on its circle
            sc.onActivity(a -> ((ListView) view[0].findViewById(R.id.widget_list)).getChildAt(0).findViewById(R.id.widget_item_check).performClick());
            Thread.sleep(6000);
            sc.onActivity(a -> {
                tree[0] = dump(view[0], 0);
                rows[0] = ((ListView) view[0].findViewById(R.id.widget_list)).getChildCount();
            });
            Bitmap after = ui.takeScreenshot();
            try (FileOutputStream out = new FileOutputStream(new File(ctx.getExternalFilesDir(null), "widget.png"))) { after.compress(Bitmap.CompressFormat.PNG, 90, out); }
            assertEquals("rows after tick, tree:" + tree[0], 1, rows[0]);
            assertFalse("ticked item still shown, tree:" + tree[0], tree[0].contains("Invertor Huawei"));
            assertTrue("app data must not change", ctx.getSharedPreferences(ItemsWidgetProvider.PREFS, Context.MODE_PRIVATE).getString("data", "").contains("Invertor Huawei"));

            sc.onActivity(a -> view[0].findViewById(R.id.widget_restore).performClick());
            Thread.sleep(6000);
            sc.onActivity(a -> rows[0] = ((ListView) view[0].findViewById(R.id.widget_list)).getChildCount());
            assertEquals("rows after restore", 2, rows[0]);
        }
    }
}
