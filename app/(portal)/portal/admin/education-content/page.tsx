"use client";

import { useState } from "react";
import { BookOpen, Plus, CheckCircle, Trash2, Edit } from "lucide-react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";

export default function AdminEducationContentPage() {
    const [articles, setArticles] = useState([
        { id: "1", title: "Your puppy's first year: a complete care guide", author: "Dr. Raneth Perera", category: "Wellness", status: "Published" },
        { id: "2", title: "Building a bowl that is balanced and joyful", author: "Dr. Shalini Fernando", category: "Nutrition", status: "Published" },
        { id: "3", title: "Know the urgent signs: when your pet needs emergency hospital care", author: "Clinical Board", category: "Emergency", status: "Published" },
    ]);
    const [addModal, setAddModal] = useState(false);
    const [title, setTitle] = useState("");
    const [author, setAuthor] = useState("Dr. Raneth Perera");
    const [category, setCategory] = useState("Wellness");

    const handleAdd = (e: React.FormEvent) => {
        e.preventDefault();
        setArticles([...articles, { id: String(Date.now()), title, author, category, status: "Published" }]);
        setAddModal(false);
        setTitle("");
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-oxford font-heading">
                        Education Articles & Clinical Hub Editorial
                    </h2>
                    <p className="text-muted text-sm mt-1">
                        Author and publish verified veterinary guides with clinical safety disclaimers.
                    </p>
                </div>

                <Button variant="primary" size="sm" onClick={() => setAddModal(true)} leftIcon={<Plus size={16} />}>
                    Publish Article
                </Button>
            </div>

            <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden divide-y divide-line">
                {articles.map((a) => (
                    <div key={a.id} className="p-5 flex items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <Badge color="oxford" variant="outline">{a.category}</Badge>
                                <Badge color="success">{a.status}</Badge>
                            </div>
                            <h4 className="font-heading font-bold text-oxford text-base">{a.title}</h4>
                            <p className="text-xs text-muted mt-0.5">Author: {a.author}</p>
                        </div>
                        <button
                            onClick={() => setArticles(articles.filter((x) => x.id !== a.id))}
                            className="text-xs text-red-500 hover:underline"
                        >
                            Archive
                        </button>
                    </div>
                ))}
            </div>

            <Modal open={addModal} onClose={() => setAddModal(false)} title="Publish Education Article" size="md">
                <form onSubmit={handleAdd} className="space-y-4">
                    <div>
                        <label className="text-xs font-bold text-oxford block mb-1">Article Title *</label>
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-bold text-oxford block mb-1">Author</label>
                            <input
                                type="text"
                                value={author}
                                onChange={(e) => setAuthor(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-oxford block mb-1">Category</label>
                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-2xl border border-line text-sm text-oxford bg-white"
                            >
                                <option value="Wellness">Wellness</option>
                                <option value="Nutrition">Nutrition</option>
                                <option value="Emergency">Emergency</option>
                                <option value="Training">Training</option>
                            </select>
                        </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                        <Button variant="ghost" size="sm" type="button" onClick={() => setAddModal(false)}>
                            Cancel
                        </Button>
                        <Button variant="primary" size="sm" type="submit">
                            Publish
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
