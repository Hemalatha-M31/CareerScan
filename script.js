
pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const analyzeBtn = document.getElementById("analyzeBtn");

analyzeBtn.addEventListener("click", async function () {

    const resume = document.getElementById("resume").files[0];
    const jobDescription = document.getElementById("jobDescription").value;
    const results = document.getElementById("results");

    if (!resume || !jobDescription.trim()) {
        alert("Please upload a PDF and enter a job description!");
        return;
    }

    if (resume.type !== "application/pdf") {
        alert("Please upload a PDF file!");
        return;
    }

    try {
        results.innerHTML = "<p>Analyzing your resume...</p>";

        const pdf = await pdfjsLib.getDocument({
            data: await resume.arrayBuffer()
        }).promise;

        let resumeText = "";

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();

            resumeText += content.items
                .map(item => item.str)
                .join(" ") + " ";
        }

        const resumeWords = new Set(
            resumeText.toLowerCase().match(/\b[a-z0-9+#.]+\b/g) || []
        );

        const stopWords = [
            "the", "and", "for", "with", "this", "that",
            "are", "you", "your", "from", "will", "have",
            "has", "our", "job", "work", "can", "all", "any", "who"
        ];

        const jobWords = [
            ...new Set(
                jobDescription.toLowerCase()
                    .match(/\b[a-z0-9+#.]+\b/g) || []
            )
        ];

        const keywords = jobWords.filter(
            word => word.length > 2 && !stopWords.includes(word)
        );

        const matched = keywords.filter(word => resumeWords.has(word));
        const missing = keywords.filter(word => !resumeWords.has(word));

        const score = keywords.length
            ? Math.round((matched.length / keywords.length) * 100)
            : 0;

        const sections = {
            "Skills": /skills|technical skills|core competencies/i.test(resumeText),
            "Education": /education|academic qualification/i.test(resumeText),
            "Experience": /experience|internship|employment/i.test(resumeText),
            "Projects": /projects|project experience/i.test(resumeText),
            "Certifications": /certifications|certificates|training/i.test(resumeText)
        };

        let suggestions = [];

        if (missing.length > 0) {
            suggestions.push("Consider adding relevant missing keywords: " + missing.join(", "));
        }

        Object.entries(sections).forEach(([name, found]) => {
            if (!found) {
                suggestions.push("Consider adding a clearly labelled " + name + " section.");
            }
        });

        if (suggestions.length === 0) {
            suggestions.push("Your resume contains all the checked sections and keywords. Review formatting and accuracy.");
        }

        results.innerHTML = `
            <h2>ATS Analysis Results</h2>

            <div class="score-card">
                <h1>${score}%</h1>
                <p>ATS Keyword Match Score</p>
            </div>

            <canvas id="atsChart"></canvas>

            <h3>Matching Keywords (${matched.length})</h3>
            <p>${matched.join(", ") || "No matches found"}</p>

            <h3>Missing Keywords (${missing.length})</h3>
            <p>${missing.join(", ") || "No missing keywords"}</p>

            <h3>Resume Section Analysis</h3>
            <div id="sectionAnalysis"></div>

            <h3>Improvement Suggestions</h3>
            <ul id="suggestionsList"></ul>

            <button id="downloadBtn">Download PDF Report</button>
        `;

        Object.entries(sections).forEach(([name, found]) => {
            const p = document.createElement("p");
            p.textContent = `${found ? "✓" : "✗"} ${name}: ${found ? "Found" : "Not Found"}`;
            document.getElementById("sectionAnalysis").appendChild(p);
        });

        suggestions.forEach(suggestion => {
            const li = document.createElement("li");
            li.textContent = suggestion;
            document.getElementById("suggestionsList").appendChild(li);
        });

        new Chart(document.getElementById("atsChart"), {
            type: "doughnut",
            data: {
                labels: ["Matched", "Missing"],
                datasets: [{
                    data: [matched.length, missing.length],
                    backgroundColor: ["#2563eb", "#f59e0b"]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { position: "bottom" }
                }
            }
        });

        // PDF Report Download
        document.getElementById("downloadBtn").addEventListener("click", function () {

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();

            let y = 20;

            function addText(text) {
                const lines = doc.splitTextToSize(String(text), 170);

                if (y + lines.length * 7 > 275) {
                    doc.addPage();
                    y = 20;
                }

                doc.text(lines, 20, y);
                y += lines.length * 7 + 3;
            }

            doc.setFontSize(20);
            addText("CareerScan - Resume Analysis Report");

            doc.setFontSize(12);
            addText("Resume: " + resume.name);
            addText("ATS Match Score: " + score + "%");

            addText("Matching Keywords:");
            addText(matched.join(", ") || "None");

            addText("Missing Keywords:");
            addText(missing.join(", ") || "None");

            addText("Resume Section Analysis:");

            Object.entries(sections).forEach(([name, found]) => {
                addText(name + ": " + (found ? "Found" : "Not Found"));
            });

            addText("Improvement Suggestions:");

            suggestions.forEach((item, index) => {
                addText((index + 1) + ". " + item);
            });

            doc.save("CareerScan_Analysis_Report.pdf");
        });

    } catch (error) {
        results.innerHTML = "<p>Unable to analyze PDF. Please try again.</p>";
        console.error(error);
    }
});
