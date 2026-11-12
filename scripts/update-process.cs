// A job contains only one helper-owned command tree. App processes are never
// assigned or killed. Suspended creation closes the child-before-assignment race.
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

public static class UpdateCommand
{
    [StructLayout(LayoutKind.Sequential)] struct Security { public int size; public IntPtr descriptor; public int inherit; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct Startup {
        public int size; public string reserved, desktop, title;
        public int x, y, width, height, charsX, charsY, fill, flags;
        public short show, reservedSize; public IntPtr reservedData, input, output, error;
    }
    [StructLayout(LayoutKind.Sequential)] struct ProcessInfo { public IntPtr process, thread; public int pid, tid; }
    [StructLayout(LayoutKind.Sequential)] struct BasicLimits {
        public long processTime, jobTime; public uint flags; public UIntPtr min, max;
        public uint active; public UIntPtr affinity; public uint priority, scheduling;
    }
    [StructLayout(LayoutKind.Sequential)] struct IoCounters { public ulong a, b, c, d, e, f; }
    [StructLayout(LayoutKind.Sequential)] struct Limits {
        public BasicLimits basic; public IoCounters io; public UIntPtr processMemory, jobMemory, peakProcess, peakJob;
    }
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetInformationJobObject(IntPtr job, int type, ref Limits info, int size);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr CreateFile(string name, uint access, uint share, ref Security security, uint mode, uint flags, IntPtr template);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CreateProcess(string app, StringBuilder command, IntPtr processAttributes, IntPtr threadAttributes,
        bool inherit, uint flags, IntPtr environment, string cwd, ref Startup startup, out ProcessInfo process);
    [DllImport("kernel32.dll")] static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process, out uint code);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr process, uint code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern uint GetFinalPathNameByHandle(IntPtr file, StringBuilder path, uint size, uint flags);
    static void Check(bool success) { if (!success) throw new Win32Exception(Marshal.GetLastWin32Error()); }

    public static void StartIndependent(string exe, string arguments, string cwd, bool hidden = false)
    {
        Startup startup = new Startup { size = Marshal.SizeOf(typeof(Startup)) };
        ProcessInfo process;
        // Own visible console (hidden only for automated tests), no inherited handles,
        // no Electron-owned job. If a restrictive parent job forbids breakaway, fail rather than quit.
        uint flags = hidden ? 0x09000000u : 0x01000010u;
        Check(CreateProcess(exe, new StringBuilder("\"" + exe + "\" " + arguments),
            IntPtr.Zero, IntPtr.Zero, false, flags, IntPtr.Zero, cwd, ref startup, out process));
        CloseHandle(process.thread);
        CloseHandle(process.process);
    }

    public static string CanonicalPath(string path)
    {
        Security security = new Security { size = Marshal.SizeOf(typeof(Security)) };
        IntPtr directory = CreateFile(path, 0, 7, ref security, 3, 0x02000000, IntPtr.Zero);
        Check(directory != new IntPtr(-1));
        try {
            StringBuilder buffer = new StringBuilder(32768);
            uint size = GetFinalPathNameByHandle(directory, buffer, (uint)buffer.Capacity, 0);
            Check(size > 0 && size < buffer.Capacity);
            string value = buffer.ToString();
            if (value.StartsWith(@"\\?\UNC\", StringComparison.OrdinalIgnoreCase)) return @"\\" + value.Substring(8);
            return value.StartsWith(@"\\?\", StringComparison.Ordinal) ? value.Substring(4) : value;
        } finally { CloseHandle(directory); }
    }

    public static int Run(string exe, string arguments, string cwd, string output, int timeoutMilliseconds)
    {
        IntPtr job = IntPtr.Zero, log = new IntPtr(-1), input = new IntPtr(-1);
        ProcessInfo process = new ProcessInfo();
        bool assigned = false;
        try {
            job = CreateJobObject(IntPtr.Zero, null);
            Check(job != IntPtr.Zero);
            Limits limits = new Limits();
            limits.basic.flags = 0x2000; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
            Check(SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(typeof(Limits))));
            Security security = new Security { size = Marshal.SizeOf(typeof(Security)), inherit = 1 };
            log = CreateFile(output, 0x40000000, 3, ref security, 2, 0x80, IntPtr.Zero);
            input = CreateFile("NUL", 0x80000000, 3, ref security, 3, 0x80, IntPtr.Zero);
            Check(log != new IntPtr(-1) && input != new IntPtr(-1));
            Startup startup = new Startup { size = Marshal.SizeOf(typeof(Startup)), flags = 0x100, input = input, output = log, error = log };
            StringBuilder command = new StringBuilder("\"" + exe + "\" " + arguments);
            Check(CreateProcess(exe, command, IntPtr.Zero, IntPtr.Zero, true, 0x08000004,
                IntPtr.Zero, cwd, ref startup, out process)); // suspended, no window
            Check(AssignProcessToJobObject(job, process.process));
            assigned = true;
            Check(ResumeThread(process.thread) != 0xffffffff);
            uint wait = WaitForSingleObject(process.process, (uint)timeoutMilliseconds);
            if (wait == 258) throw new TimeoutException("Command timeout; helper-owned command job stopped.");
            Check(wait == 0);
            uint code;
            Check(GetExitCodeProcess(process.process, out code));
            return (int)code;
        } finally {
            // Only a newly created suspended command can reach the unassigned case.
            if (!assigned && process.process != IntPtr.Zero) TerminateProcess(process.process, 1);
            if (job != IntPtr.Zero) CloseHandle(job);
            if (process.process != IntPtr.Zero) { WaitForSingleObject(process.process, 5000); CloseHandle(process.process); }
            if (process.thread != IntPtr.Zero) CloseHandle(process.thread);
            if (log != new IntPtr(-1)) CloseHandle(log);
            if (input != new IntPtr(-1)) CloseHandle(input);
        }
    }
}
