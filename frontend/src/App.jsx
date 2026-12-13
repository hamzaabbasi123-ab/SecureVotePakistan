
import React, { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

function AdminDashboard({
tab, setTab, stats, loadAdmin, newVoter, setNewVoter, addVoter,
voters, changeVoterStatus, isAddingVoter, newElection, setNewElection, createElection,
selectedElection, setSelectedElection, elections, candidateName,
setCandidateName, addCandidate, changeElectionStatus, logs
}) {
return (
    <section>
      <h2>Administrator Dashboard</h2>
      <p>Manage fictional demo voters and elections.</p>

      <div className="admin-tabs">
        {["overview", "voters", "elections", "audit"].map(item => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={tab === item ? "primary" : ""}
          >
            {item.toUpperCase()}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <>
          <div className="stats-grid">
            {[
              ["Total Users", stats.total_users],
              ["Registered Voters", stats.total_voters],
              ["Elections", stats.total_elections],
              ["Candidates", stats.total_candidates],
              ["Votes", stats.total_votes]
            ].map(([label, value]) => (
              <article className="stat-card" key={label}>
                <h3>{value ?? 0}</h3>
                <p>{label}</p>
              </article>
            ))}
          </div>
          <button onClick={() => loadAdmin()}>
            Refresh Statistics
          </button>
        </>
      )}

      {tab === "voters" && (
        <>
          <article className="panel">
            <h3>Add Demo Voter</h3>
            <form onSubmit={addVoter}>
              <label>Full name
                <input required value={newVoter.full_name}
                  onChange={e => setNewVoter({
                    ...newVoter, full_name: e.target.value
                  })} />
              </label>

              <label>Fictional CNIC
                <input required placeholder="44444-4444444-4"
                  value={newVoter.cnic}
                  onChange={e => setNewVoter({
                    ...newVoter, cnic: e.target.value
                  })} />
              </label>

              <button className="primary" type="submit" disabled={isAddingVoter}>
                {isAddingVoter ? "Adding Voter..." : "Add Voter"}
              </button>
            </form>
          </article>

          <h3>Voter Registry</h3>
          {voters.map(voter => (
            <article className="card" key={voter.id}>
              <h3>{voter.full_name}</h3>
              <p>CNIC: {voter.cnic}</p>
              <p>Status: {voter.status}</p>
              <p>
                Demo face enrollment: {
                  voter.face_enrolled ? "Yes" : "No"
                }
              </p>
              <button onClick={() => changeVoterStatus(voter)}>
                {voter.status === "eligible"
                  ? "Suspend Voter" : "Restore Eligibility"}
              </button>
            </article>
          ))}
        </>
      )}

      {tab === "elections" && (
        <>
          <article className="panel">
            <h3>Create Election</h3>
            <form onSubmit={createElection}>
              <label>Election title
                <input required value={newElection.title}
                  onChange={e => setNewElection({
                    ...newElection, title: e.target.value
                  })} />
              </label>

              <label>Description
                <textarea value={newElection.description}
                  onChange={e => setNewElection({
                    ...newElection, description: e.target.value
                  })} />
              </label>

              <button className="primary">Create Draft Election</button>
            </form>
          </article>

          <article className="panel">
            <h3>Add Candidate</h3>
            <form onSubmit={addCandidate}>
              <label>Select draft election
                <select required value={selectedElection}
                  onChange={e => setSelectedElection(e.target.value)}>
                  <option value="">Choose election</option>
                  {elections.filter(e => e.status === "draft").map(e => (
                    <option key={e.id} value={e.id}>{e.title}</option>
                  ))}
                </select>
              </label>

              <label>Candidate name
                <input required value={candidateName}
                  onChange={e => setCandidateName(e.target.value)} />
              </label>

              <button className="primary">Add Candidate</button>
            </form>
          </article>

          <h3>Manage Elections</h3>
          {elections.map(election => (
            <article className="card" key={election.id}>
              <h3>{election.title}</h3>
              <p>{election.description}</p>
              <p>Status: <strong>{election.status}</strong></p>

              {election.status === "draft" && (
                <button onClick={() =>
                  changeElectionStatus(election, "active")
                }>
                  Activate
                </button>
              )}

              {election.status === "active" && (
                <button onClick={() =>
                  changeElectionStatus(election, "closed")
                }>
                  Close Election
                </button>
              )}

              {election.status === "closed" && (
                <button onClick={() =>
                  changeElectionStatus(election, "draft")
                }>
                  Reopen as Draft
                </button>
              )}
            </article>
          ))}
        </>
      )}

      {tab === "audit" && (
        <>
          <h3>Administrative Audit Logs</h3>
          {logs.map(log => (
            <article className="card" key={log.id}>
              <strong>{log.action}</strong>
              <p>{log.target_type}: {log.target_id}</p>
              <p>{log.details}</p>
              <small>{log.created_at}</small>
            </article>
          ))}
        </>
      )}
    </section>
  );
}

export default function App() {
  const [token, setToken] = useState("");
  const [role, setRole] = useState("voter");
  const [page, setPage] = useState("login");
  const [tab, setTab] = useState("overview");
  const [msg, setMsg] = useState("");

  const [elections, setElections] = useState([]);
  const [results, setResults] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [voters, setVoters] = useState([]);
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({});

  const [selectedElection, setSelectedElection] = useState("");
  const [selectedCandidate, setSelectedCandidate] = useState("");

  const [signup, setSignup] = useState({
    full_name: "", email: "", cnic: "", password: ""
  });

  const [login, setLogin] = useState({
    email: "", password: "", cnic: ""
  });

  const [newVoter, setNewVoter] = useState({
    full_name: "", cnic: "", face_enrolled: true
  });
  const [isAddingVoter, setIsAddingVoter] = useState(false);

  const [newElection, setNewElection] = useState({
    title: "", description: ""
  });

  const [candidateName, setCandidateName] = useState("");

  async function request(path, opts = {}, authToken = token) {
    const response = await fetch(API + path, {
      ...opts,
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: "Bearer " + authToken } : {}),
        ...(opts.headers || {})
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.detail || "Request failed");
    }

    return data;
  }

  async function loadPublic() {
    try {
      setElections(await request("/elections"));
      setResults(await request("/results"));
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function loadAdmin(authToken = token) {
    try {
      const [overview, voterList, electionList, auditList] =
        await Promise.all([
          request("/admin/overview", {}, authToken),
          request("/admin/voters", {}, authToken),
          request("/elections", {}, authToken),
          request("/admin/audit-logs", {}, authToken)
        ]);

      setStats(overview);
      setVoters(voterList);
      setElections(electionList);
      setLogs(auditList);
    } catch (error) {
      setMsg(error.message);
    }
  }

  useEffect(() => {
    loadPublic();
  }, []);

  async function doSignup(event) {
    event.preventDefault();

    try {
      const data = await request("/auth/signup", {
        method: "POST",
        body: JSON.stringify(signup)
      });

      setMsg(data.message);
      setPage("login");
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function doLogin(event) {
    event.preventDefault();

    try {
      const data = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify(login)
      });

      const profile = await request(
        "/auth/me", {}, data.access_token
      );

      setToken(data.access_token);
      setRole(profile.role);
      setMsg("Welcome, " + profile.full_name);

      if (profile.role === "admin") {
        setPage("admin");
        setTab("overview");
        await loadAdmin(data.access_token);
      } else {
        setPage("dashboard");
        await loadPublic();
      }
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function logout() {
    setToken("");
    setRole("voter");
    setPage("login");
    setMsg("You have logged out.");
  }

  async function openVoting(election) {
    setSelectedElection(election.id);
    setSelectedCandidate("");

    try {
      setCandidates(
        await request(`/elections/${election.id}/candidates`)
      );
      setPage("vote");
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function verify() {
    try {
      const data = await request("/voting/demo-verify", {
        method: "POST",
        body: JSON.stringify({
          election_id: selectedElection,
          cnic: login.cnic
        })
      });

      setMsg(data.message);
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function cast() {
    try {
      const data = await request("/votes/cast", {
        method: "POST",
        body: JSON.stringify({
          election_id: selectedElection,
          candidate_id: selectedCandidate
        })
      });

      setMsg(data.message);
      setPage("dashboard");
      await loadPublic();
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function addVoter(event) {
    event.preventDefault();

    if (isAddingVoter) return;

    const voterPayload = {
      full_name: newVoter.full_name.trim(),
      cnic: newVoter.cnic.trim(),
      face_enrolled: Boolean(newVoter.face_enrolled)
    };

    if (!voterPayload.full_name || !voterPayload.cnic) {
      setMsg("Please enter the demo voter's full name and fictional CNIC.");
      return;
    }

    setIsAddingVoter(true);
    setMsg("");

    try {
      // Create the voter in the backend.
      const data = await request("/admin/voters", {
        method: "POST",
        body: JSON.stringify(voterPayload)
      });

      // Fetch the registry directly so the new record appears immediately.
      const voterList = await request("/admin/voters");
      const refreshedVoters = Array.isArray(voterList)
        ? voterList
        : (voterList.voters || voterList.items || []);

      setVoters(refreshedVoters);
      setNewVoter({ full_name: "", cnic: "", face_enrolled: true });
      setMsg(data.message || "Demo voter added successfully.");

      // Refresh overview and audit information without risking the voter list.
      try {
        const [overview, electionList, auditList] = await Promise.all([
          request("/admin/overview"),
          request("/elections"),
          request("/admin/audit-logs")
        ]);
        setStats(overview);
        setElections(electionList);
        setLogs(auditList);
      } catch (refreshError) {
        // The voter has already been created; keep the successful result visible.
        console.error("Additional admin data refresh failed:", refreshError);
      }
    } catch (error) {
      setMsg(error.message || "Unable to add demo voter.");
    } finally {
      setIsAddingVoter(false);
    }
  }

  async function changeVoterStatus(voter) {
    const status =
      voter.status === "eligible" ? "suspended" : "eligible";

    try {
      const data = await request(
        `/admin/voters/${voter.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status })
        }
      );

      setMsg(data.message);
      await loadAdmin();
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function createElection(event) {
    event.preventDefault();

    try {
      const data = await request("/admin/elections", {
        method: "POST",
        body: JSON.stringify(newElection)
      });

      setMsg(data.message);
      setNewElection({ title: "", description: "" });
      await loadAdmin();
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function addCandidate(event) {
    event.preventDefault();

    if (!selectedElection) {
      setMsg("Select an election first.");
      return;
    }

    try {
      const data = await request(
        `/admin/elections/${selectedElection}/candidates`,
        {
          method: "POST",
          body: JSON.stringify({ name: candidateName })
        }
      );

      setMsg(data.message);
      setCandidateName("");
      await loadAdmin();
    } catch (error) {
      setMsg(error.message);
    }
  }

  async function changeElectionStatus(election, status) {
    try {
      const data = await request(
        `/admin/elections/${election.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status })
        }
      );

      setMsg(data.message);
      await loadAdmin();
    } catch (error) {
      setMsg(error.message);
    }
  }



  return (
    <div className="shell">
      <header>
        <div className="brand">
          <span className="flag">★</span>
          <div>
            <h1>SecureVote Pakistan</h1>
            <small>Educational online voting prototype</small>
          </div>
        </div>

        <nav>
          <button onClick={() => setPage("results")}>
            Public Results
          </button>

          {token && role === "admin" && (
            <button onClick={() => {
              setPage("admin");
              loadAdmin();
            }}>
              Admin Dashboard
            </button>
          )}

          {token && role === "voter" && (
            <button onClick={() => setPage("dashboard")}>
              Dashboard
            </button>
          )}

          {token && <button onClick={logout}>Logout</button>}
        </nav>
      </header>

      <main>
        <aside className="notice">
          Classroom prototype • Fictional voter records •
          Face verification simulated
        </aside>

        {page === "signup" && (
          <section className="panel">
            <h2>Create Account</h2>
            <form onSubmit={doSignup}>
              {["full_name", "email", "cnic", "password"].map(key => (
                <label key={key}>{key.replace("_", " ")}
                  <input required
                    type={key === "password" ? "password" :
                      key === "email" ? "email" : "text"}
                    value={signup[key]}
                    onChange={e => setSignup({
                      ...signup, [key]: e.target.value
                    })}
                  />
                </label>
              ))}
              <button className="primary">Signup</button>
            </form>
            <button onClick={() => setPage("login")}>Back to Login</button>
          </section>
        )}

        {page === "login" && (
          <section className="panel">
            <h2>Login</h2>
            <form onSubmit={doLogin}>
              <label>Email
                <input required type="email" value={login.email}
                  onChange={e => setLogin({
                    ...login, email: e.target.value
                  })} />
              </label>

              <label>Password
                <input required type="password" value={login.password}
                  onChange={e => setLogin({
                    ...login, password: e.target.value
                  })} />
              </label>

              <label>Fictional CNIC for demo voting verification
                <input placeholder="11111-1111111-1"
                  value={login.cnic}
                  onChange={e => setLogin({
                    ...login, cnic: e.target.value
                  })} />
              </label>

              <button className="primary">Login</button>
            </form>
            <button onClick={() => setPage("signup")}>
              Create Account
            </button>
          </section>
        )}

        {page === "admin" && role === "admin" && (
          <AdminDashboard
            tab={tab}
            setTab={setTab}
            stats={stats}
            loadAdmin={loadAdmin}
            newVoter={newVoter}
            setNewVoter={setNewVoter}
            addVoter={addVoter}
            voters={voters}
            isAddingVoter={isAddingVoter}
            changeVoterStatus={changeVoterStatus}
            newElection={newElection}
            setNewElection={setNewElection}
            createElection={createElection}
            selectedElection={selectedElection}
            setSelectedElection={setSelectedElection}
            elections={elections}
            candidateName={candidateName}
            setCandidateName={setCandidateName}
            addCandidate={addCandidate}
            changeElectionStatus={changeElectionStatus}
            logs={logs}
          />
        )}

        {page === "dashboard" && role === "voter" && (
          <section>
            <h2>Voter Dashboard</h2>
            <p>Browse available demo elections.</p>

            {elections.map(election => (
              <article className="card" key={election.id}>
                <h3>{election.title}</h3>
                <p>{election.description}</p>
                <span className="pill">{election.status}</span>

                {election.status === "active" && (
                  <button className="primary"
                    onClick={() => openVoting(election)}>
                    Open Voting
                  </button>
                )}
              </article>
            ))}
          </section>
        )}

        {page === "vote" && (
          <section className="panel">
            <h2>Voting</h2>
            <div className="warning">
              Demo identity verification only. No camera or
              facial recognition is performed.
            </div>

            <button onClick={verify}>
              Simulate Face Verification
            </button>

            <h3>Select Candidate</h3>
            {candidates.map(candidate => (
              <label className="candidate" key={candidate.id}>
                <input type="radio" name="candidate"
                  onChange={() => setSelectedCandidate(candidate.id)} />
                {candidate.name}
              </label>
            ))}

            <button className="primary"
              disabled={!selectedCandidate} onClick={cast}>
              Submit Demo Vote
            </button>
          </section>
        )}

        {page === "results" && (
          <section>
            <h2>Public Results</h2>
            <p>This page is public.</p>

            {results.map(election => (
              <article className="card" key={election.election_id}>
                <h3>{election.title}</h3>
                {election.results.map(result => (
                  <div className="result" key={result.candidate_id}>
                    <span>{result.candidate_name}</span>
                    <strong>{result.votes}</strong>
                  </div>
                ))}
              </article>
            ))}
          </section>
        )}

        {msg && <div className="message">{msg}</div>}
      </main>

      <footer>
        SecureVote Pakistan • Academic demo only •
        Not an official election system
      </footer>
    </div>
  );
}
