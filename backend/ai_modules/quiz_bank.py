"""
Built-in quiz bank for common programming topics.
Used as a fallback when the Gemini API quota is exceeded.
"""
import random

QUIZ_BANK = {
    "python": [
        {"type": "MCQ", "question": "Which of the following is used to define a function in Python?", "options": ["A. func", "B. def", "C. function", "D. define"], "correct_answer": "B", "explanation": "In Python, the 'def' keyword is used to define a function."},
        {"type": "MCQ", "question": "What is the output of print(type([]))?", "options": ["A. <class 'list'>", "B. <class 'array'>", "C. <class 'tuple'>", "D. <class 'set'>"], "correct_answer": "A", "explanation": "[] creates an empty list, and type([]) returns <class 'list'>."},
        {"type": "MCQ", "question": "Which data type is immutable in Python?", "options": ["A. list", "B. dict", "C. tuple", "D. set"], "correct_answer": "C", "explanation": "Tuples are immutable in Python — once created, their elements cannot be changed."},
        {"type": "MCQ", "question": "What does the 'len()' function return?", "options": ["A. The last element", "B. The number of items in an object", "C. The type of object", "D. The memory size"], "correct_answer": "B", "explanation": "len() returns the number of items (length) in an object like list, string, dict, etc."},
        {"type": "MCQ", "question": "What is the correct syntax for list comprehension in Python?", "options": ["A. [x for x in range(10)]", "B. {x for x in range(10)}", "C. (x for x in range(10))", "D. <x for x in range(10)>"], "correct_answer": "A", "explanation": "List comprehension uses square brackets: [expression for item in iterable]."},
        {"type": "MCQ", "question": "What is the output of 5 // 2 in Python?", "options": ["A. 2.5", "B. 3", "C. 2", "D. 1"], "correct_answer": "C", "explanation": "// is the floor division operator. 5 // 2 = 2 (quotient without remainder)."},
        {"type": "MCQ", "question": "Which keyword is used to handle exceptions in Python?", "options": ["A. catch", "B. except", "C. handle", "D. error"], "correct_answer": "B", "explanation": "Python uses 'except' (not 'catch' like Java/JS) to handle exceptions."},
        {"type": "MCQ", "question": "What does 'self' refer to in a Python class method?", "options": ["A. The class itself", "B. The current instance of the class", "C. The parent class", "D. A global variable"], "correct_answer": "B", "explanation": "'self' refers to the current object/instance of the class that the method is called on."},
        {"type": "True/False", "question": "Python is a statically typed language.", "correct_answer": "False", "explanation": "Python is dynamically typed — variables can change type at runtime without explicit declaration."},
        {"type": "True/False", "question": "In Python, indentation is used to define code blocks.", "correct_answer": "True", "explanation": "Unlike many other languages that use braces {}, Python uses indentation to define code blocks."},
        {"type": "MCQ", "question": "What method is used to add an element to the end of a list?", "options": ["A. add()", "B. insert()", "C. append()", "D. push()"], "correct_answer": "C", "explanation": "list.append(element) adds an element to the end of the list."},
        {"type": "MCQ", "question": "How do you start a comment in Python?", "options": ["A. //", "B. /* */", "C. #", "D. --"], "correct_answer": "C", "explanation": "In Python, single-line comments start with the # character."},
        {"type": "MCQ", "question": "What is the output of bool('') in Python?", "options": ["A. True", "B. False", "C. None", "D. Error"], "correct_answer": "B", "explanation": "An empty string '' is a falsy value in Python, so bool('') returns False."},
        {"type": "True/False", "question": "Python supports multiple inheritance.", "correct_answer": "True", "explanation": "Python supports multiple inheritance — a class can inherit from more than one parent class."},
        {"type": "MCQ", "question": "Which module is used for regular expressions in Python?", "options": ["A. regex", "B. re", "C. regexp", "D. pattern"], "correct_answer": "B", "explanation": "The 're' module provides support for regular expressions in Python."},
    ],
    "java": [
        {"type": "MCQ", "question": "Which of the following is the correct way to declare a variable in Java?", "options": ["A. var x = 10", "B. int x = 10;", "C. x = 10", "D. declare int x = 10"], "correct_answer": "B", "explanation": "Java is statically typed. You must declare the type: int x = 10;"},
        {"type": "MCQ", "question": "What is the parent class of all classes in Java?", "options": ["A. Base", "B. Super", "C. Object", "D. Main"], "correct_answer": "C", "explanation": "In Java, java.lang.Object is the root class — every class implicitly extends it."},
        {"type": "MCQ", "question": "Which keyword is used to prevent a class from being subclassed in Java?", "options": ["A. static", "B. abstract", "C. final", "D. private"], "correct_answer": "C", "explanation": "The 'final' keyword prevents a class from being inherited/subclassed."},
        {"type": "MCQ", "question": "What is the size of an int data type in Java?", "options": ["A. 8 bits", "B. 16 bits", "C. 32 bits", "D. 64 bits"], "correct_answer": "C", "explanation": "In Java, 'int' is a 32-bit signed integer (range: -2^31 to 2^31 - 1)."},
        {"type": "MCQ", "question": "Which interface must be implemented to make a class usable in a for-each loop?", "options": ["A. Iterator", "B. Comparable", "C. Iterable", "D. Collection"], "correct_answer": "C", "explanation": "A class must implement the Iterable<T> interface to be used in a for-each loop."},
        {"type": "True/False", "question": "Java supports multiple inheritance through classes.", "correct_answer": "False", "explanation": "Java does NOT support multiple inheritance through classes. It supports it through interfaces."},
        {"type": "MCQ", "question": "What is JVM in Java?", "options": ["A. Java Virtual Machine", "B. Java Variable Manager", "C. Java Version Module", "D. Java Verification Method"], "correct_answer": "A", "explanation": "JVM (Java Virtual Machine) executes Java bytecode and provides platform independence."},
        {"type": "MCQ", "question": "Which access modifier makes a member accessible only within the same class?", "options": ["A. public", "B. protected", "C. default", "D. private"], "correct_answer": "D", "explanation": "'private' restricts access to only within the same class — the most restrictive modifier."},
        {"type": "MCQ", "question": "What is the output of: System.out.println(10 % 3);", "options": ["A. 3", "B. 0", "C. 1", "D. 2"], "correct_answer": "C", "explanation": "% is the modulo operator. 10 % 3 = 1 (remainder when 10 is divided by 3)."},
        {"type": "True/False", "question": "In Java, String is a primitive data type.", "correct_answer": "False", "explanation": "String is a class (reference type) in Java, not a primitive. The primitives are int, char, boolean, etc."},
        {"type": "MCQ", "question": "Which collection class allows duplicate elements and maintains insertion order?", "options": ["A. HashSet", "B. TreeSet", "C. ArrayList", "D. HashMap"], "correct_answer": "C", "explanation": "ArrayList allows duplicates and maintains insertion order, unlike Set implementations."},
        {"type": "MCQ", "question": "What keyword is used to call the parent class constructor in Java?", "options": ["A. parent()", "B. super()", "C. base()", "D. this()"], "correct_answer": "B", "explanation": "super() is used to call the parent class constructor from a child class."},
        {"type": "True/False", "question": "Java is an interpreted language only.", "correct_answer": "False", "explanation": "Java is both compiled (to bytecode) and interpreted (JVM executes bytecode). It's often called compiled-interpreted."},
        {"type": "MCQ", "question": "Which exception is thrown when dividing by zero in Java?", "options": ["A. NullPointerException", "B. ArithmeticException", "C. NumberFormatException", "D. IllegalArgumentException"], "correct_answer": "B", "explanation": "Dividing an integer by zero throws ArithmeticException: / by zero."},
        {"type": "MCQ", "question": "What does OOP stand for?", "options": ["A. Object Oriented Programming", "B. Open Object Processing", "C. Ordered Object Protocol", "D. Object Operation Programming"], "correct_answer": "A", "explanation": "OOP stands for Object-Oriented Programming — a paradigm based on objects, classes, inheritance, etc."},
    ],
    "coding": [
        {"type": "MCQ", "question": "What is the time complexity of Binary Search?", "options": ["A. O(n)", "B. O(n²)", "C. O(log n)", "D. O(1)"], "correct_answer": "C", "explanation": "Binary search halves the search space each step, giving O(log n) time complexity."},
        {"type": "MCQ", "question": "Which data structure uses LIFO (Last In First Out) principle?", "options": ["A. Queue", "B. Stack", "C. Linked List", "D. Tree"], "correct_answer": "B", "explanation": "A Stack follows LIFO — the last element pushed is the first one popped."},
        {"type": "MCQ", "question": "What is the worst-case time complexity of Bubble Sort?", "options": ["A. O(n log n)", "B. O(n)", "C. O(n²)", "D. O(log n)"], "correct_answer": "C", "explanation": "Bubble Sort has O(n²) worst-case complexity due to its nested loop structure."},
        {"type": "True/False", "question": "A linked list allows O(1) time access to elements by index.", "correct_answer": "False", "explanation": "Linked lists require O(n) traversal to access an element by index, unlike arrays which are O(1)."},
        {"type": "MCQ", "question": "Which of the following is NOT a sorting algorithm?", "options": ["A. Merge Sort", "B. Quick Sort", "C. Binary Search", "D. Heap Sort"], "correct_answer": "C", "explanation": "Binary Search is a searching algorithm, not a sorting algorithm."},
        {"type": "MCQ", "question": "In Git, which command is used to save changes to the local repository?", "options": ["A. git save", "B. git push", "C. git commit", "D. git add"], "correct_answer": "C", "explanation": "git commit saves staged changes to the local repository with a message."},
        {"type": "MCQ", "question": "What does SQL stand for?", "options": ["A. Structured Query Language", "B. Simple Query Language", "C. Standard Question Language", "D. Sequential Query Logic"], "correct_answer": "A", "explanation": "SQL stands for Structured Query Language, used to interact with relational databases."},
        {"type": "True/False", "question": "REST APIs must use HTTP POST for all operations.", "correct_answer": "False", "explanation": "REST uses different HTTP methods: GET (read), POST (create), PUT/PATCH (update), DELETE (delete)."},
        {"type": "MCQ", "question": "Which of the following is a NoSQL database?", "options": ["A. MySQL", "B. PostgreSQL", "C. MongoDB", "D. SQLite"], "correct_answer": "C", "explanation": "MongoDB is a NoSQL document database. MySQL, PostgreSQL, and SQLite are relational (SQL) databases."},
        {"type": "MCQ", "question": "What does API stand for?", "options": ["A. Application Programming Interface", "B. Applied Protocol Integration", "C. Automated Programming Input", "D. Application Process Identifier"], "correct_answer": "A", "explanation": "API stands for Application Programming Interface — it defines how software components communicate."},
        {"type": "MCQ", "question": "What is the purpose of a try-catch block?", "options": ["A. To repeat code", "B. To handle exceptions/errors gracefully", "C. To define functions", "D. To import modules"], "correct_answer": "B", "explanation": "try-catch blocks are used to handle runtime exceptions and prevent program crashes."},
        {"type": "MCQ", "question": "Which HTTP status code represents 'Not Found'?", "options": ["A. 200", "B. 301", "C. 404", "D. 500"], "correct_answer": "C", "explanation": "HTTP 404 means the requested resource was not found on the server."},
        {"type": "True/False", "question": "A binary tree can have at most 2 children per node.", "correct_answer": "True", "explanation": "By definition, a binary tree is a tree where each node has at most two children (left and right)."},
        {"type": "MCQ", "question": "What is recursion?", "options": ["A. A loop that runs forever", "B. A function that calls itself", "C. A type of array", "D. A database query"], "correct_answer": "B", "explanation": "Recursion is a programming technique where a function calls itself to solve a smaller version of the same problem."},
        {"type": "MCQ", "question": "Which principle does DRY refer to in software development?", "options": ["A. Don't Repeat Yourself", "B. Dynamic Runtime Yield", "C. Data Retrieval Yearning", "D. Direct Resource Yield"], "correct_answer": "A", "explanation": "DRY stands for 'Don't Repeat Yourself' — avoid code duplication by abstracting reusable logic."},
    ],
    "data structures": [
        {"type": "MCQ", "question": "Which data structure is best for implementing a browser's back button?", "options": ["A. Queue", "B. Stack", "C. Heap", "D. Graph"], "correct_answer": "B", "explanation": "A Stack (LIFO) is ideal for browser history — visiting pages pushes them on, back button pops them."},
        {"type": "MCQ", "question": "What is the time complexity of accessing an element in a hash table (average case)?", "options": ["A. O(n)", "B. O(log n)", "C. O(n²)", "D. O(1)"], "correct_answer": "D", "explanation": "Hash tables provide O(1) average-case lookup using a hash function to find the bucket directly."},
        {"type": "True/False", "question": "A queue follows the FIFO principle.", "correct_answer": "True", "explanation": "Queue is First In First Out — the element added first is removed first, like a real-world queue."},
    ],
    "web development": [
        {"type": "MCQ", "question": "What does HTML stand for?", "options": ["A. HyperText Markup Language", "B. High Tech Modern Language", "C. HyperTransfer Markup Logic", "D. HyperText Modeling Language"], "correct_answer": "A", "explanation": "HTML stands for HyperText Markup Language — the standard language for creating web pages."},
        {"type": "MCQ", "question": "Which CSS property is used to change the text color?", "options": ["A. font-color", "B. text-color", "C. color", "D. foreground"], "correct_answer": "C", "explanation": "The 'color' CSS property sets the text/foreground color of an element."},
        {"type": "MCQ", "question": "What does CSS stand for?", "options": ["A. Computer Style Sheets", "B. Cascading Style Sheets", "C. Creative Style System", "D. Coded Style Syntax"], "correct_answer": "B", "explanation": "CSS stands for Cascading Style Sheets — it describes the presentation of HTML documents."},
        {"type": "True/False", "question": "JavaScript is a statically typed language.", "correct_answer": "False", "explanation": "JavaScript is dynamically typed. TypeScript is the statically typed superset of JavaScript."},
    ],
}

import re

# Fuzzy topic matching
TOPIC_ALIASES = {
    "python": ["python", "py", "python3", "django", "flask", "pandas"],
    "java": ["java", "java programming", "core java", "oop", "object oriented", "spring"],
    "web development": ["web development", "web dev", "html", "css", "javascript", "js", "frontend", "react"],
    "data structures": ["data structures", "dsa", "arrays", "linked list", "trees", "graphs"],
    "coding": ["coding", "programming", "algorithms", "general programming", "cs", "computer science"],
}


def find_topic_key(subject: str, chapter: str) -> str | None:
    """Find the best matching topic key from the quiz bank."""
    search_text = f"{subject} {chapter}".lower().strip()
    for key, aliases in TOPIC_ALIASES.items():
        for alias in aliases:
            # Use word boundaries to avoid matching substrings like 'java' in 'javascript'
            pattern = rf"\b{re.escape(alias)}\b"
            if re.search(pattern, search_text):
                return key
    return None


def get_fallback_questions(
    subject: str,
    chapter: str,
    difficulty: str,
    num_questions: int,
    question_types: list,
) -> list[dict]:
    """
    Return a shuffled subset of pre-built quiz questions for the given topic.
    Falls back to a mix of all topics if no specific match is found.
    """
    topic_key = find_topic_key(subject, chapter)
    
    if topic_key:
        pool = QUIZ_BANK[topic_key]
    else:
        # Mix from all pools
        pool = []
        for questions in QUIZ_BANK.values():
            pool.extend(questions)
    
    # Filter by question type if specified
    if question_types:
        filtered = [q for q in pool if q["type"] in question_types]
        if filtered:
            pool = filtered
    
    random.shuffle(pool)
    selected = pool[:num_questions]
    
    # Tag as fallback so frontend can show a notice
    selected_copied = []
    for q in selected:
        q_copy = dict(q)  # copy
        q_copy["is_fallback"] = True
        selected_copied.append(q_copy)
    
    return selected_copied
