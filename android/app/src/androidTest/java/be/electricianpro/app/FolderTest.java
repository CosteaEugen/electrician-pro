package be.electricianpro.app;

import static org.junit.Assert.*;

import android.content.Intent;
import android.os.Environment;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.nio.file.Files;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Shares an address the way Google Maps does, picks a folder, and checks the files really land in Documents. */
@RunWith(AndroidJUnit4.class)
public class FolderTest {
    private static String js(ActivityScenario<MainActivity> sc, String code) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        String[] out = new String[1];
        sc.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(code, v -> { out[0] = v; done.countDown(); }));
        done.await(10, TimeUnit.SECONDS);
        return out[0];
    }

    @Test
    public void sharedAddressMakesAFolder() throws Exception {
        String name = "Test" + System.currentTimeMillis();
        Intent share = new Intent(InstrumentationRegistry.getInstrumentation().getTargetContext(), MainActivity.class)
                .setAction(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Brico\nRue X 1, Charleroi\nhttps://maps.app.goo.gl/abc");
        try (ActivityScenario<MainActivity> sc = ActivityScenario.launch(share)) {
            Thread.sleep(12000);
            String text = js(sc, "document.body.innerText");
            assertTrue("shared address shown: " + text, text.contains("Rue X 1, Charleroi"));
            js(sc, "(()=>{const i=document.getElementById('site-new');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'" + name + "');i.dispatchEvent(new Event('input',{bubbles:true}))})()");
            Thread.sleep(500);
            js(sc, "document.getElementById('site-new').form.requestSubmit()");
            Thread.sleep(5000);
            File info = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS), "ElectricianPro/" + name + "/informatii.txt");
            assertTrue("file exists: " + info + " page: " + js(sc, "document.body.innerText"), info.exists());
            assertTrue(new String(Files.readAllBytes(info.toPath()), "UTF-8").contains("https://maps.app.goo.gl/abc"));

            // back to the folder list, long-press (context menu) on the folder, refuse once, then accept
            js(sc, "[...document.querySelectorAll('button')].find(b=>b.innerText.startsWith('\u2039')).click()");
            Thread.sleep(1500);
            String press = "[...document.querySelectorAll('button')].find(b=>b.innerText.includes('" + name + "')).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))";
            js(sc, "window.confirm=()=>false;" + press);
            Thread.sleep(2000);
            assertTrue("kept when refused", info.exists());
            js(sc, "window.confirm=()=>true;" + press);
            Thread.sleep(4000);
            assertFalse("folder removed from the phone, page: " + js(sc, "document.body.innerText"), info.getParentFile().exists());
        }
    }
}
