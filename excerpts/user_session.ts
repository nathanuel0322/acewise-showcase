// Load the signed-in user, their role's profile row, and keep it live.
// From src/GlobalFunctions.tsx (getTableName) and src/components/global/Routing.tsx.
// Logging, commented-out code and the push-notification setup are removed;
// the onAuthStateChange handler repeats the getSession branch and is left out.
//
// Supabase auth knows who you are; the role in your user metadata says which
// table holds your profile. The app merges the two into one `user` object,
// then subscribes to changes on your own row, so when an admin moves you to a
// new group or an instructor updates your score, every screen updates without
// a reload.

export function getTableName(role: string) {
    if (role !== "SuperAdmin") {
        switch (role) {
            case "Administrator":
                return "administrators";
            case "Instructor":
                return "instructors";
            case "Mentor":
                return "mentors";
            case "Worksite":
                return "worksites";
            case "Business":
                return "businesses";
            case "Student":
                return "students";
            default:
                throw new Error(`Invalid role: ${role}`);
        }
    }
}

// In the router component:

useEffect(() => {
    (async () => {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
            console.error("Error getting session:", error);
        } else {
            if (data.session) {
                setSession(data.session);
                const tablename = getTableName(data.session.user.user_metadata.role);
                if (tablename) {
                    Promise.resolve().then(async () => {
                        const { data: userdata, error: usererror } = await supabase
                            .from(tablename)
                            .select("*")
                            .eq("email", data.session.user.email)
                            .single();
                        if (usererror) {
                            console.error("Error getting user data:", usererror);
                        } else {
                            setUser({
                                ...data.session.user,
                                ...userdata,
                                role: data.session.user.user_metadata.role,
                            });
                        }
                    });
                }
                setSessionChecked(true);
            }
        }
    })();
}, []);

useEffect(() => {
    if (user && !hasSubscribed) {
        const table = getTableName(user?.role as string);
        const filter = "email=eq." + user.email;
        supabase
            .channel(`${user?.id}`)
            .on(
                // @ts-ignore
                "postgres_changes",
                { event: "*", schema: "public", table, filter },
                (payload: PayloadType) => {
                    if (payload.eventType !== "DELETE") {
                        setUser((prev) => ({ ...prev, ...payload.new }));
                    }
                }
            )
            .subscribe();
        setHasSubscribed(true);
    } else if (!user) {
        // Signed out: drop the subscription so the next user starts clean
        supabase.removeAllChannels();
        setHasSubscribed(false);
    }
}, [user]);
