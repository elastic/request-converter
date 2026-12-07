import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.lang.reflect.InvocationTargetException;
import java.util.LinkedHashMap;
import java.util.Map;
import org.example.RequestConverter;
import org.example.UnsupportedEndpointException;

// Integration test helper, so the Java tests don't start a JVM per example.
//   Batch convert <in.json> <out.json> <url>: converts {id: requests} to complete programs.
//   Batch run: reads example class names from stdin and runs each one's main.
public class Batch {
    static final String DONE = "@@done@@";

    public static void main(String[] args) throws Exception {
        if (args[0].equals("convert")) {
            convert(new File(args[1]), new File(args[2]), args[3]);
        } else {
            run();
        }
    }

    static void convert(File in, File out, String url) throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        Map<String, String> inputs = mapper.readValue(in, new TypeReference<LinkedHashMap<String, String>>() {});
        Map<String, Map<String, Object>> results = new LinkedHashMap<>();
        for (Map.Entry<String, String> input : inputs.entrySet()) {
            Map<String, Object> result = new LinkedHashMap<>();
            try {
                result.put("code", new RequestConverter().convertToDsl(input.getValue(), true, url));
            } catch (UnsupportedEndpointException e) {
                result.put("error", String.valueOf(e.getMessage()));
                result.put("unsupported", true);
            } catch (Throwable e) {
                result.put("error", String.valueOf(e));
            }
            results.put(input.getKey(), result);
        }
        mapper.writeValue(out, results);
    }

    // Answers each id with a line starting with DONE, followed by the error if the example threw.
    static void run() throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        PrintStream out = System.out;
        for (String id; (id = in.readLine()) != null; ) {
            String error = "";
            try {
                Class.forName("org.example." + id).getMethod("main", String[].class).invoke(null, (Object) new String[0]);
            } catch (InvocationTargetException e) {
                error = String.valueOf(e.getCause());
            } catch (Throwable e) {
                error = String.valueOf(e);
            }
            out.println(DONE + " " + error.replace('\n', ' '));
            out.flush();
        }
    }
}
